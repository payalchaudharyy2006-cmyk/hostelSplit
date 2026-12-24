import { Router } from 'express';
import { getMe, login, signup } from '../controllers/authController.js';
import { protect, requireDb } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireDb);
router.post('/signup', signup);
router.post('/login', login);
router.get('/me', protect, getMe);

export default router;
