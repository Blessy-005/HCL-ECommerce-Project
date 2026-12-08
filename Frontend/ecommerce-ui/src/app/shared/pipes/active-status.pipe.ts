import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'activeStatus',
  standalone: true
})
export class ActiveStatusPipe implements PipeTransform {
  transform(isActive: boolean | undefined | null): string {
    return isActive === false ? 'Inactive' : 'Active';
  }
}
