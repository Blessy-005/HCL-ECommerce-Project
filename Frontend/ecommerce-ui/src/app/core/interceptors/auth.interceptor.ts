import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const savedUser = localStorage.getItem('ecommerce_user');

  if (!savedUser) return next(req);

  try {
    const user = JSON.parse(savedUser);

    if (!user.token) return next(req);

    return next(req.clone({
      setHeaders: {
        Authorization: `Bearer ${user.token}`
      }
    }));
  } catch {
    localStorage.removeItem('ecommerce_user');
    return next(req);
  }
};
