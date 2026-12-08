import { Routes } from '@angular/router';
import { LoginComponent } from './features/auth/login.component';
import { RegisterComponent } from './features/auth/register.component';
import { HomeComponent } from './features/home/home.component';
import { ProductsComponent } from './features/products/products.component';
import { ProductDetailsComponent } from './features/products/product-details.component';
import { AdminProductsComponent } from './features/products/admin-products.component';
import { ProductFormComponent } from './features/products/product-form.component';
import { CategoriesComponent } from './features/categories/categories.component';
import { CartComponent } from './features/cart/cart.component';
import { OrderConfirmationComponent } from './features/orders/order-confirmation.component';
import { MyOrdersComponent } from './features/orders/my-orders.component';
import { PaymentComponent } from './features/payments/payment.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'products', component: ProductsComponent },
  { path: 'products/:id', component: ProductDetailsComponent },
  { path: 'categories', redirectTo: 'admin/categories', pathMatch: 'full' },
  { path: 'admin/categories', component: CategoriesComponent },
  { path: 'admin/products', component: AdminProductsComponent },
  { path: 'admin/products/new', component: ProductFormComponent },
  { path: 'admin/products/edit/:id', component: ProductFormComponent },
  { path: 'cart', component: CartComponent },
  { path: 'orders', component: MyOrdersComponent },
  { path: 'order-confirmation/:id', component: OrderConfirmationComponent },
  { path: 'payment/:orderId', component: PaymentComponent },
  { path: '**', redirectTo: '' }
];
