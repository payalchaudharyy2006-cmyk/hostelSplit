import { Router } from 'express';
import {
  addGroupMember,
  createGroup,
  getGroupById,
  getGroups,
  removeGroupMember,
} from '../controllers/groupController.js';
import { protect, requireDb } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireDb, protect);
router.route('/').get(getGroups).post(createGroup);
router.route('/:id').get(getGroupById);
router.post('/:id/members', addGroupMember);
router.delete('/:id/members/:memberId', removeGroupMember);

export default router;
