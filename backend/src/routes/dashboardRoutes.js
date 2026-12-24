import { Router } from 'express';
import { getDashboardSummary } from '../controllers/dashboardController.js';
import { protect, requireDb } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireDb, protect);
router.get('/', getDashboardSummary);

export default router;
