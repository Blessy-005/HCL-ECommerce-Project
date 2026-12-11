import { Routes } from '@angular/router';
import { LoginComponent } from './features/auth/login.component';
import { RegisterComponent } from './features/auth/register.component';
import { HomeComponent } from './features/home/home.component';
import { ProductsComponent } from './features/products/products.component';
import { ProductDetailsComponent } from './features/products/product-details.component';
import { AdminProductsComponent } from './features/products/admin-products.component';
import { ProductFormComponent } from './features/products/product-form.component';
import { CategoriesComponent } from './features/categories/categories.component';
import { AdminDashboardComponent } from './features/admin/admin-dashboard.component';
import { InventoryManagementComponent } from './features/admin/inventory-management.component';
import { CartComponent } from './features/cart/cart.component';
import { CheckoutComponent } from './features/orders/checkout.component';
import { OrderConfirmationComponent } from './features/orders/order-confirmation.component';
import { MyOrdersComponent } from './features/orders/my-orders.component';
import { PaymentComponent } from './features/payments/payment.component';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  {
    path: 'products',
    component: ProductsComponent,
    canActivate: [authGuard]
  },
  {
    path: 'products/:id',
    component: ProductDetailsComponent,
    canActivate: [authGuard]
  },
  { path: 'categories', redirectTo: 'admin/categories', pathMatch: 'full' },
  {
    path: 'admin/dashboard',
    component: AdminDashboardComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] }
  },
  {
    path: 'admin/inventory',
    component: InventoryManagementComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] }
  },
  {
    path: 'admin/categories',
    component: CategoriesComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] }
  },
  {
    path: 'admin/products',
    component: AdminProductsComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] }
  },
  {
    path: 'admin/products/new',
    component: ProductFormComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] }
  },
  {
    path: 'admin/products/edit/:id',
    component: ProductFormComponent,
    canActivate: [authGuard, roleGuard],
    data: { roles: ['Admin'] }
  },
  {
    path: 'cart',
    component: CartComponent,
    canActivate: [authGuard]
  },
  {
    path: 'checkout',
    component: CheckoutComponent,
    canActivate: [authGuard]
  },
  {
    path: 'orders',
    component: MyOrdersComponent,
    canActivate: [authGuard]
  },
  {
    path: 'orders/:id',
    component: OrderConfirmationComponent,
    canActivate: [authGuard]
  },
  {
    path: 'order-confirmation/:id',
    component: OrderConfirmationComponent,
    canActivate: [authGuard]
  },
  {
    path: 'payment/:orderId',
    component: PaymentComponent,
    canActivate: [authGuard]
  },
  { path: '**', redirectTo: '' }
];
