import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { CartResponse } from '../../core/models/cart.model';
import { NavbarComponent } from '../../shared/components/navbar.component';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';

export function noWhitespaceOnlyValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (typeof raw !== 'string') {
      return null;
    }
    if (raw.length > 0 && raw.trim().length === 0) {
      return { whitespaceOnly: true };
    }
    return null;
  };
}

export function postalCodeValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = (control.value ?? '').toString().trim();
    if (!raw) {
      return null;
    }
    return /^\d{5,6}$/.test(raw) ? null : { invalidPostalCode: true };
  };
}

export function assembleDeliveryAddress(formValue: {
  addressLines?: (string | null)[];
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
}): string {
  const lines = (formValue.addressLines ?? [])
    .map(line => (line ?? '').trim())
    .filter(line => line.length > 0);
  const city = (formValue.city ?? '').trim();
  const state = (formValue.state ?? '').trim();
  const postalCode = (formValue.postalCode ?? '').trim();

  const regionPart = [city, state].filter(Boolean).join(', ');
  const regionWithPin = postalCode ? `${regionPart} - ${postalCode}` : regionPart;

  return [...lines, regionWithPin].filter(Boolean).join(', ');
}

export function combinedAddressLengthValidator(minLength: number, maxLength: number): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const assembled = assembleDeliveryAddress(group.value ?? {});
    if (!assembled) {
      return null;
    }
    if (assembled.length < minLength) {
      return { addressTooShort: { requiredLength: minLength, actualLength: assembled.length } };
    }
    if (assembled.length > maxLength) {
      return { addressTooLong: { maxLength, actualLength: assembled.length } };
    }
    return null;
  };
}

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, NavbarComponent, SiteFooterComponent],
  template: `
    <app-navbar />

    <main class="cart-page">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a routerLink="/">Home</a>
        <span aria-hidden="true">/</span>
        <a routerLink="/cart">Shopping Cart</a>
        <span aria-hidden="true">/</span>
        <span>Checkout</span>
      </nav>

      <section class="cart-heading">
        <p class="eyebrow" style="margin: 0 0 6px; color: var(--primary); font-size: 12px; font-weight: 800; letter-spacing: 0.08em;">CHECKOUT</p>
        <h1>Delivery &amp; Order Review</h1>
        <p>Enter your shipping address and verify your items before confirming.</p>
      </section>

      @if (loadingCart()) {
        <div class="loading-panel" role="status">
          <div class="spinner" aria-hidden="true"></div>
          <p class="muted-meta" style="margin: 0; font-size: 15px;">Loading your checkout summary...</p>
        </div>
      } @else if (loadError()) {
        <div class="management-card">
          <p class="cart-error" role="alert">{{ loadError() }}</p>
          <div class="center-actions">
            <button type="button" class="primary-btn" (click)="loadCart()">Retry</button>
            <a routerLink="/cart" class="secondary-btn link-btn">Back to Cart</a>
          </div>
        </div>
      } @else if (!cart() || cart()!.items.length === 0) {
        <section class="empty-cart">
          <div class="empty-cart-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
          </div>
          <h2>Your cart is empty</h2>
          <p>Add products before checking out.</p>
          <a routerLink="/products" class="primary-btn link-btn">Explore Products</a>
        </section>
      } @else if (cart(); as currentCart) {
        @if (submitError()) {
          <p class="cart-error" role="alert">{{ submitError() }}</p>
        }

        <section class="checkout-layout">
          <form
            [formGroup]="checkoutForm"
            (ngSubmit)="confirmOrder()"
            class="checkout-form-card"
            novalidate>
            <h2>Delivery Address</h2>

            <div formArrayName="addressLines" class="form-group-block">
              <div class="section-header-row">
                <label>Address Lines</label>
                @if (addressLines.length < maxAddressLines) {
                  <button
                    type="button"
                    class="clear-filters-btn"
                    (click)="addAddressLine()">
                    + Add Address Line
                  </button>
                }
              </div>

              @for (lineCtrl of addressLines.controls; track $index) {
                <div class="address-line-row">
                  <input
                    type="text"
                    class="search-input"
                    [formControlName]="$index"
                    [placeholder]="$index === 0 ? 'House no., Street name (Required)' : 'Apartment, Floor, or Landmark (Optional)'"
                    [attr.aria-label]="'Address line ' + ($index + 1)"
                  />

                  @if ($index > 0) {
                    <button
                      type="button"
                      class="remove-button"
                      (click)="removeAddressLine($index)">
                      Remove
                    </button>
                  }
                </div>

                @if (lineCtrl.touched && lineCtrl.errors) {
                  <p class="validation-msg" role="alert">
                    @if (lineCtrl.errors['required'] || lineCtrl.errors['whitespaceOnly']) {
                      Address line cannot be empty or spaces only.
                    } @else if (lineCtrl.errors['minlength']) {
                      Address line must be at least 5 characters.
                    } @else if (lineCtrl.errors['maxlength']) {
                      Address line cannot exceed 150 characters.
                    }
                  </p>
                }
              }
            </div>

            <div class="checkout-field-grid">
              <div class="form-group-block">
                <label for="city">City</label>
                <input
                  id="city"
                  type="text"
                  class="search-input"
                  formControlName="city"
                  placeholder="e.g. Bengaluru"
                />
                @if (cityControl.touched && cityControl.errors) {
                  <p class="validation-msg" role="alert">
                    @if (cityControl.errors['required'] || cityControl.errors['whitespaceOnly']) {
                      City is required.
                    } @else if (cityControl.errors['minlength']) {
                      City must be at least 2 characters.
                    } @else if (cityControl.errors['maxlength']) {
                      City cannot exceed 60 characters.
                    }
                  </p>
                }
              </div>

              <div class="form-group-block">
                <label for="state">State</label>
                <input
                  id="state"
                  type="text"
                  class="search-input"
                  formControlName="state"
                  placeholder="e.g. Karnataka"
                />
                @if (stateControl.touched && stateControl.errors) {
                  <p class="validation-msg" role="alert">
                    @if (stateControl.errors['required'] || stateControl.errors['whitespaceOnly']) {
                      State is required.
                    } @else if (stateControl.errors['minlength']) {
                      State must be at least 2 characters.
                    } @else if (stateControl.errors['maxlength']) {
                      State cannot exceed 60 characters.
                    }
                  </p>
                }
              </div>

              <div class="form-group-block">
                <label for="postalCode">Postal Code</label>
                <input
                  id="postalCode"
                  type="text"
                  class="search-input"
                  formControlName="postalCode"
                  placeholder="e.g. 560001"
                />
                @if (postalCodeControl.touched && postalCodeControl.errors) {
                  <p class="validation-msg" role="alert">
                    @if (postalCodeControl.errors['required'] || postalCodeControl.errors['whitespaceOnly']) {
                      Postal code is required.
                    } @else if (postalCodeControl.errors['invalidPostalCode']) {
                      Enter a valid 5 or 6 digit postal code.
                    }
                  </p>
                }
              </div>
            </div>

            @if (checkoutForm.touched && checkoutForm.errors) {
              <p class="validation-msg" role="alert">
                @if (checkoutForm.errors['addressTooShort']) {
                  Full delivery address must be at least 10 characters.
                } @else if (checkoutForm.errors['addressTooLong']) {
                  Full delivery address cannot exceed 500 characters.
                }
              </p>
            }

            <div class="checkout-actions">
              <button
                type="submit"
                class="checkout-button"
                [disabled]="checkoutForm.invalid || submitting()">
                {{ submitting() ? 'Placing Order...' : 'Confirm Order' }}
              </button>

              <a routerLink="/cart" class="clear-cart-button link-btn">Back to Cart</a>
            </div>
          </form>

          <aside class="cart-summary">
            <h2>Order Review</h2>
            <div class="checkout-items-review">
              @for (item of currentCart.items; track item.cartItemId) {
                <div class="checkout-review-row">
                  <div>
                    <strong>{{ item.productName }}</strong>
                    <div class="muted-meta">
                      {{ item.quantity }} &times; &#8377;{{ item.price | number:'1.2-2' }}
                    </div>
                  </div>
                  <strong>&#8377;{{ item.subtotal | number:'1.2-2' }}</strong>
                </div>
              }
            </div>

            <div class="summary-row">
              <span>Products</span>
              <strong>{{ currentCart.items.length }}</strong>
            </div>
            <div class="summary-row">
              <span>Total Units</span>
              <strong>{{ totalUnits() }}</strong>
            </div>
            <div class="summary-row total-row">
              <span>Total Amount</span>
              <strong>&#8377;{{ currentCart.totalAmount | number:'1.2-2' }}</strong>
            </div>
          </aside>
        </section>
      }
    </main>

    <app-site-footer />
  `
})
export class CheckoutComponent implements OnInit {
  private cartService = inject(CartService);
  private orderService = inject(OrderService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  readonly maxAddressLines = 3;

  cart = signal<CartResponse | null>(null);
  totalUnits = computed(() =>
    (this.cart()?.items ?? []).reduce((sum, item) => sum + item.quantity, 0)
  );
  loadingCart = signal(true);
  loadError = signal('');
  submitError = signal('');
  submitting = signal(false);

  checkoutForm = new FormGroup(
    {
      addressLines: new FormArray<FormControl<string>>([
        this.createPrimaryAddressLineControl()
      ]),
      city: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(60),
          noWhitespaceOnlyValidator()
        ]
      }),
      state: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(60),
          noWhitespaceOnlyValidator()
        ]
      }),
      postalCode: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          noWhitespaceOnlyValidator(),
          postalCodeValidator()
        ]
      })
    },
    { validators: [combinedAddressLengthValidator(10, 500)] }
  );

  get addressLines(): FormArray<FormControl<string>> {
    return this.checkoutForm.controls.addressLines;
  }

  get cityControl(): FormControl<string> {
    return this.checkoutForm.controls.city;
  }

  get stateControl(): FormControl<string> {
    return this.checkoutForm.controls.state;
  }

  get postalCodeControl(): FormControl<string> {
    return this.checkoutForm.controls.postalCode;
  }

  ngOnInit(): void {
    this.loadCart();
  }

  loadCart(): void {
    this.loadingCart.set(true);
    this.loadError.set('');

    this.cartService
      .getCart()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.cart.set(response);
          this.loadingCart.set(false);
        },
        error: error => {
          this.loadError.set(
            error.status === 401
              ? 'Please log in before checking out.'
              : 'Unable to load your cart for checkout.'
          );
          this.loadingCart.set(false);
        }
      });
  }

  private createPrimaryAddressLineControl(): FormControl<string> {
    return new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(5),
        Validators.maxLength(150),
        noWhitespaceOnlyValidator()
      ]
    });
  }

  addAddressLine(): void {
    if (this.addressLines.length >= this.maxAddressLines) {
      return;
    }
    this.addressLines.push(
      new FormControl('', {
        nonNullable: true,
        validators: [Validators.maxLength(150), noWhitespaceOnlyValidator()]
      })
    );
  }

  removeAddressLine(index: number): void {
    if (index <= 0 || index >= this.addressLines.length) {
      return;
    }
    this.addressLines.removeAt(index);
  }

  buildDeliveryAddress(): string {
    return assembleDeliveryAddress(this.checkoutForm.getRawValue());
  }

  confirmOrder(): void {
    this.submitError.set('');
    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      return;
    }

    if (this.submitting() || !this.cart()?.items.length) {
      return;
    }

    this.submitting.set(true);

    this.orderService
      .placeOrder({ deliveryAddress: this.buildDeliveryAddress() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: order => {
          this.submitting.set(false);
          this.cartService.resetCartState();
          void this.router.navigate(['/order-confirmation', order.orderId]);
        },
        error: error => {
          this.submitting.set(false);
          this.submitError.set(
            typeof error.error === 'string'
              ? error.error
              : 'Unable to place order. Please check your details and try again.'
          );
        }
      });
  }
}
