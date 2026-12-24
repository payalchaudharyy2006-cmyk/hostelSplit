import { Router } from 'express';
import {
  createExpense,
  deleteExpense,
  getExpenseById,
  getExpenses,
  updateExpense,
} from '../controllers/expenseController.js';
import { protect, requireDb } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireDb, protect);
router.route('/').get(getExpenses).post(createExpense);
router
  .route('/:id')
  .get(getExpenseById)
  .patch(updateExpense)
  .delete(deleteExpense);

export default router;
