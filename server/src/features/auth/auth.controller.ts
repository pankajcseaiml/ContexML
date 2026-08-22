import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';

export class AuthController {
  static async signup(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = req.body;
      const user = await AuthService.signup(email, password);
      
      return res.status(201).json({
        message: 'User created successfully',
        user: { id: user.id, email: user.email, role: user.role }
      });
    } catch (error) {
      return next(error);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = req.body;
      const result = await AuthService.login(email, password);
      
      return res.status(200).json({
        message: 'Login successful',
        user: { id: result.user.id, email: result.user.email, role: result.user.role },
        accessToken: result.accessToken,
        refreshToken: result.refreshToken
      });
    } catch (error) {
      return next(error);
    }
  }

  static async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = req.body;
      const result = await AuthService.refresh(refreshToken);
      
      return res.status(200).json({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken
      });
    } catch (error) {
      return next(error);
    }
  }
}
