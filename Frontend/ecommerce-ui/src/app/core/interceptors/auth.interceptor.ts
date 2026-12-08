import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { TokenService } from '../services/token.service';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenService = inject(TokenService);
  const authService = inject(AuthService);
  const router = inject(Router);

  const isPublicAuthRequest =
    req.url.includes('/auth/login') || req.url.includes('/auth/register');

  let outgoingReq = req;
  if (!isPublicAuthRequest && !req.headers.has('Authorization')) {
    const token = tokenService.getToken();
    if (token) {
      outgoingReq = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }
  }

  return next(outgoingReq).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        if (error.status === 401 && !isPublicAuthRequest) {
          authService.logout();
          const currentUrl = router.url;
          if (!currentUrl.startsWith('/login') && !currentUrl.startsWith('/register')) {
            void router.navigate(['/login'], {
              queryParams: { returnUrl: currentUrl || '/' }
            });
          }
        }
      }
      return throwError(() => error);
    })
  );
};
