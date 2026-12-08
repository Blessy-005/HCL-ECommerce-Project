import { TestBed } from '@angular/core/testing';
import { SimpleChange } from '@angular/core';
import { vi } from 'vitest';
import { CategoryFormComponent } from './category-form.component';

describe('CategoryFormComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryFormComponent]
    }).compileComponents();
  });

  it('should create and enforce required and minLength validation', () => {
    const fixture = TestBed.createComponent(CategoryFormComponent);
    const component = fixture.componentInstance;

    expect(component).toBeTruthy();
    expect(component.form.invalid).toBe(true);

    component.form.patchValue({ categoryName: 'A' });
    expect(component.form.invalid).toBe(true);

    component.form.patchValue({ categoryName: 'Electronics' });
    expect(component.form.valid).toBe(true);
  });

  it('should emit trimmed category payload on valid submit', () => {
    const fixture = TestBed.createComponent(CategoryFormComponent);
    const component = fixture.componentInstance;
    const saveSpy = vi.spyOn(component.save, 'emit');

    component.form.setValue({
      categoryName: '  Books  ',
      description: '  Reading material  ',
      isActive: true
    });
    component.onSubmit();

    expect(saveSpy).toHaveBeenCalledWith({
      categoryName: 'Books',
      description: 'Reading material',
      isActive: true
    });
  });

  it('should populate form in edit mode and emit cancelEdit', () => {
    const fixture = TestBed.createComponent(CategoryFormComponent);
    const component = fixture.componentInstance;
    const cancelSpy = vi.spyOn(component.cancelEdit, 'emit');

    const existing = {
      categoryId: 4,
      categoryName: 'Audio',
      description: 'Speakers',
      isActive: false
    };
    component.category = existing;
    component.ngOnChanges({
      category: new SimpleChange(null, existing, true)
    });

    expect(component.form.getRawValue()).toEqual({
      categoryName: 'Audio',
      description: 'Speakers',
      isActive: false
    });

    component.onCancel();
    expect(cancelSpy).toHaveBeenCalled();
  });
});
