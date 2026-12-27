import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from '../header/header.component';
import { FooterComponent } from '../footer/footer.component';
import { SupabaseService } from '../../services/supabase.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { User } from '@supabase/supabase-js';

@Component({
  selector: 'app-main-layout', // dopasuj do swojej nazwy
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, FooterComponent],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss'
})
export class MainLayoutComponent implements OnInit {
  private supabaseService = inject(SupabaseService);
  private destroyRef = inject(DestroyRef);

  userDisplayName = 'Użytkownik';

  ngOnInit(): void {
    this.supabaseService.currentUser$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(user => {
      this.userDisplayName = this.resolveDisplayName(user);
    });
  }

  async handleLogout(): Promise<void> {
    await this.supabaseService.signOut();
    // opcjonalnie nawigacja do /login, jeśli guard nie robi tego automatycznie
  }

  private resolveDisplayName(user: User | null): string {
    if (!user) return 'Gość';

    const meta = user.user_metadata ?? {};
    const fromMeta = meta['display_name'] || meta['full_name'] || meta['name'] || meta['username'];

    if (typeof fromMeta === 'string' && fromMeta.trim()) {
      return fromMeta.trim();
    }

    if (user.email) {
      return user.email.split('@')[0];
    }

    return 'Użytkownik';
  }
}
