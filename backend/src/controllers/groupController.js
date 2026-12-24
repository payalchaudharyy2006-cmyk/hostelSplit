import {
  generateInviteCode,
  Group,
  GROUP_CATEGORIES,
} from '../models/Group.js';
import { GroupMember } from '../models/GroupMember.js';
import { computeUserBalances } from '../services/balanceService.js';
import { AppError } from '../utils/AppError.js';
import {
  EMAIL_REGEX,
  formatCurrency,
  fromPaise,
  getInitials,
  normalizeEmail,
} from '../utils/money.js';
import {
  runWithOptionalTransaction,
  withSession,
} from '../utils/transaction.js';

function serializeGroup(group, netBalancePaise = 0) {
  const netBalance = fromPaise(netBalancePaise);
  const balanceTone =
    netBalancePaise > 0
      ? 'positive'
      : netBalancePaise < 0
        ? 'negative'
        : 'settled';
  const prefix = netBalancePaise > 0 ? '+' : netBalancePaise < 0 ? '-' : '';

  return {
    id: String(group._id),
    name: group.name,
    initials: group.initials || getInitials(group.name),
    inviteCode: group.inviteCode || null,
    category: group.category,
    description: group.description || '',
    members: (group.members || []).map((member) => ({
      id: String(member._id),
      name: member.name,
      email: member.email,
      userId: member.userId ? String(member.userId) : null,
    })),
    membersCount: (group.members || []).length,
    netBalancePaise,
    netBalanceAmount: netBalance,
    netBalance: `${prefix}${formatCurrency(Math.abs(netBalance))}`,
    balanceTone,
    createdAt: group.createdAt,
  };
}

export async function findAccessibleGroup(groupId, user) {
  const userEmail = normalizeEmail(user.email);
  const group = await Group.findOne({
    _id: groupId,
    $or: [{ createdBy: user._id }, { 'members.email': userEmail }],
  });
  if (!group) {
    throw new AppError('Group not found.', 404);
  }
  return group;
}

export async function getGroups(req, res) {
  const { groups, groupNetPaise } = await computeUserBalances(req.user);

  const formatted = groups
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((group) =>
      serializeGroup(group, groupNetPaise.get(String(group._id)) || 0)
    );

  res.status(200).json({
    status: 'success',
    results: formatted.length,
    groups: formatted,
  });
}

export async function getGroupById(req, res) {
  const group = await findAccessibleGroup(req.params.id, req.user);
  const { groupNetPaise } = await computeUserBalances(req.user);

  res.status(200).json({
    status: 'success',
    group: serializeGroup(group, groupNetPaise.get(String(group._id)) || 0),
  });
}

export async function createGroup(req, res) {
  const { name, description, category, members } = req.body || {};
  const trimmedName = typeof name === 'string' ? name.trim() : '';

  if (trimmedName.length < 2) {
    throw new AppError('Group name must be at least 2 characters long.', 400);
  }

  let safeCategory = 'Hostel';
  if (category !== undefined) {
    if (typeof category !== 'string' || !GROUP_CATEGORIES.includes(category)) {
      throw new AppError(
        `Invalid category. Allowed values: ${GROUP_CATEGORIES.join(', ')}.`,
        400
      );
    }
    safeCategory = category;
  }

  const creatorEmail = normalizeEmail(req.user.email);
  const incomingMembers = members === undefined ? [] : members;
  if (!Array.isArray(incomingMembers)) {
    throw new AppError('Members must be an array.', 400);
  }

  const seenEmails = new Set();
  const cleanMembers = [];

  for (const item of incomingMembers) {
    const memberName = typeof item?.name === 'string' ? item.name.trim() : '';
    const memberEmail = normalizeEmail(item?.email);

    if (memberName.length < 2) {
      throw new AppError('Each member must have a valid name.', 400);
    }
    if (!EMAIL_REGEX.test(memberEmail)) {
      throw new AppError(`Invalid member email address: ${memberEmail}`, 400);
    }
    if (seenEmails.has(memberEmail)) {
      throw new AppError(
        `Duplicate member email in group: ${memberEmail}`,
        400
      );
    }
    seenEmails.add(memberEmail);
    cleanMembers.push({
      name: memberName,
      email: memberEmail,
      userId: memberEmail === creatorEmail ? req.user._id : null,
    });
  }

  // Always include the creator automatically in Group.members[]
  if (creatorEmail && !seenEmails.has(creatorEmail)) {
    seenEmails.add(creatorEmail);
    cleanMembers.unshift({
      name: req.user.fullName?.trim() || creatorEmail,
      email: creatorEmail,
      userId: req.user._id,
    });
  }

  if (cleanMembers.length === 0) {
    throw new AppError('Please add at least one member to the group.', 400);
  }

  const group = await runWithOptionalTransaction(async (session) => {
    const createPayload = {
      name: trimmedName,
      description: typeof description === 'string' ? description.trim() : '',
      category: safeCategory,
      initials: getInitials(trimmedName),
      inviteCode: generateInviteCode(),
      members: cleanMembers,
      createdBy: req.user._id,
    };

    const createdResult = session
      ? await Group.create([createPayload], { session })
      : await Group.create(createPayload);
    const createdGroup = Array.isArray(createdResult)
      ? createdResult[0]
      : createdResult;

    const memberDocs = (createdGroup.members || []).map((member) => {
      const email = normalizeEmail(member.email);
      return {
        groupId: createdGroup._id,
        userId: member.userId || (email === creatorEmail ? req.user._id : null),
        legacyMemberId: String(member._id),
        name: member.name,
        email,
        role: email === creatorEmail ? 'creator' : 'member',
      };
    });

    try {
      await GroupMember.insertMany(memberDocs, withSession(session));
    } catch (syncError) {
      if (!session && typeof createdGroup.deleteOne === 'function') {
        await createdGroup.deleteOne();
      }
      throw syncError;
    }

    return createdGroup;
  });

  res.status(201).json({
    status: 'success',
    group: serializeGroup(group, 0),
  });
}

export async function addGroupMember(req, res) {
  const group = await findAccessibleGroup(req.params.id, req.user);
  const memberName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const memberEmail = normalizeEmail(req.body?.email);

  if (memberName.length < 2) {
    throw new AppError('Member name must be at least 2 characters long.', 400);
  }
  if (!EMAIL_REGEX.test(memberEmail)) {
    throw new AppError('Please provide a valid member email address.', 400);
  }
  const exists = group.members.some(
    (member) => normalizeEmail(member.email) === memberEmail
  );
  if (exists) {
    throw new AppError('This email is already a member of the group.', 409);
  }

  const isCreatorEmail = memberEmail === normalizeEmail(req.user.email);
  const newMemberSubdoc = {
    name: memberName,
    email: memberEmail,
    userId: isCreatorEmail ? req.user._id : null,
  };

  await runWithOptionalTransaction(async (session) => {
    group.members.push(newMemberSubdoc);
    await group.save(withSession(session));

    const addedMember = group.members[group.members.length - 1];
    const isGroupCreator =
      isCreatorEmail && String(group.createdBy) === String(req.user._id);

    try {
      await GroupMember.updateOne(
        { groupId: group._id, email: memberEmail },
        {
          $set: {
            name: memberName,
            legacyMemberId: addedMember?._id ? String(addedMember._id) : null,
            ...(isCreatorEmail ? { userId: req.user._id } : {}),
          },
          $setOnInsert: {
            groupId: group._id,
            email: memberEmail,
            userId: isCreatorEmail ? req.user._id : null,
            role: isGroupCreator ? 'creator' : 'member',
          },
        },
        withSession(session, { upsert: true })
      );
    } catch (syncError) {
      if (!session && addedMember && typeof addedMember.deleteOne === 'function') {
        addedMember.deleteOne();
        await group.save();
      }
      throw syncError;
    }
  });

  const { groupNetPaise } = await computeUserBalances(req.user);

  res.status(200).json({
    status: 'success',
    group: serializeGroup(group, groupNetPaise.get(String(group._id)) || 0),
  });
}

export async function removeGroupMember(req, res) {
  const group = await findAccessibleGroup(req.params.id, req.user);
  if (group.members.length <= 1) {
    throw new AppError('A group must keep at least one member.', 400);
  }

  const target = group.members.id(req.params.memberId);
  if (!target) {
    throw new AppError('Member not found in this group.', 404);
  }

  const isCreator = String(group.createdBy) === String(req.user._id);
  const isSelf = normalizeEmail(target.email) === normalizeEmail(req.user.email);

  if (!isCreator && !isSelf) {
    throw new AppError(
      'Only the group creator can remove other members.',
      403
    );
  }

  const targetEmail = normalizeEmail(target.email);
  const removedSnapshot = {
    _id: target._id,
    name: target.name,
    email: target.email,
    userId: target.userId || null,
  };

  await runWithOptionalTransaction(async (session) => {
    target.deleteOne();
    await group.save(withSession(session));

    try {
      // Historical Split records are intentionally preserved when a member leaves.
      await GroupMember.deleteOne(
        { groupId: group._id, email: targetEmail },
        withSession(session)
      );
    } catch (syncError) {
      if (!session) {
        group.members.push(removedSnapshot);
        await group.save();
      }
      throw syncError;
    }
  });

  const { groupNetPaise } = await computeUserBalances(req.user);

  res.status(200).json({
    status: 'success',
    group: serializeGroup(group, groupNetPaise.get(String(group._id)) || 0),
  });
}

export async function joinGroupByInviteCode(req, res) {
  const rawCode = req.body?.inviteCode;
  const code = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';

  if (code.length < 6 || !/^[A-Z0-9]+$/.test(code)) {
    throw new AppError('Please provide a valid invite code.', 400);
  }

  const group = await Group.findOne({ inviteCode: code });
  if (!group) {
    throw new AppError('No group found with that invite code.', 404);
  }

  const userEmail = normalizeEmail(req.user.email);
  const alreadyMember =
    String(group.createdBy) === String(req.user._id) ||
    (group.members || []).some(
      (member) => normalizeEmail(member.email) === userEmail
    );

  if (alreadyMember) {
    throw new AppError('You are already a member of this group.', 409);
  }

  const newMemberSubdoc = {
    name: req.user.fullName?.trim() || userEmail,
    email: userEmail,
    userId: req.user._id,
  };

  await runWithOptionalTransaction(async (session) => {
    group.members.push(newMemberSubdoc);
    await group.save(withSession(session));

    const addedMember = group.members[group.members.length - 1];
    try {
      await GroupMember.updateOne(
        { groupId: group._id, email: userEmail },
        {
          $set: {
            name: newMemberSubdoc.name,
            legacyMemberId: addedMember?._id ? String(addedMember._id) : null,
            userId: req.user._id,
          },
          $setOnInsert: {
            groupId: group._id,
            email: userEmail,
            role: 'member',
          },
        },
        withSession(session, { upsert: true })
      );
    } catch (syncError) {
      if (!session && addedMember && typeof addedMember.deleteOne === 'function') {
        addedMember.deleteOne();
        await group.save();
      }
      throw syncError;
    }
  });

  const { groupNetPaise } = await computeUserBalances(req.user);

  res.status(200).json({
    status: 'success',
    group: serializeGroup(group, groupNetPaise.get(String(group._id)) || 0),
  });
}
