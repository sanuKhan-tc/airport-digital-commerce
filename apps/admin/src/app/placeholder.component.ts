import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'airport-placeholder',
  standalone: true,
  template: `<section class="panel"><h1>{{ route.snapshot.data['title'] }}</h1>
    <p>Foundation only. This feature is scheduled for a later phase.</p></section>`
})
export class PlaceholderComponent {
  readonly route = inject(ActivatedRoute);
}
