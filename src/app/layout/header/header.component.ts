import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { User } from '@supabase/supabase-js';
import { SupabaseService } from '../../services/supabase.service';

@Component({
  selector: 'app-header',
  imports: [],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss'
})
export class HeaderComponent implements OnInit {
  private supabaseService = inject(SupabaseService);
  private destroyRef = inject(DestroyRef);

  displayName = 'Użytkownik';
  userEmail = '';

  ngOnInit(): void {
    this.supabaseService.currentUser$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(user => {
      this.displayName = this.resolveDisplayName(user);
      this.userEmail = user?.email ?? '';
    });
  }

  onLogout(): void {
    this.supabaseService.signOut();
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
