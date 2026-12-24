import { Router } from 'express';
import {
  createSettlement,
  getSettlementById,
  getSettlementPlan,
  getSettlements,
  markSettlementSettled,
} from '../controllers/settlementController.js';
import { protect, requireDb } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireDb, protect);
router.route('/').get(getSettlements).post(createSettlement);
router.get('/plan/:groupId', getSettlementPlan);
router.route('/:id').get(getSettlementById);
router.patch('/:id/settle', markSettlementSettled);

export default router;
