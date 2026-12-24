import { Router } from 'express';
import { getBalances } from '../controllers/balanceController.js';
import { protect, requireDb } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireDb, protect);
router.get('/', getBalances);

export default router;
