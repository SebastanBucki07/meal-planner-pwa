import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

import { ProfileMapper } from '../mappers/profile.mapper';
import { environment } from '../../../environment';
import { Profile } from '../models';

@Injectable({
  providedIn: 'root'
})
export class ProfileService {
  private supabase: SupabaseClient;

  profile = signal<Profile | null>(null);
  loading = signal<boolean>(false);
  saving = signal<boolean>(false);

  constructor() {
    this.supabase = createClient(environment.SUPABASE_URL, environment.SUPABASE_ANON_KEY);
  }

  async loadProfile(): Promise<Profile | null> {
    this.loading.set(true);
    try {
      const {
        data: { user },
        error: authError
      } = await this.supabase.auth.getUser();
      if (authError || !user) return null;

      const userId = user.id;

      // 1. Pobranie profilu z tabeli new_profiles
      const { data: profileData, error } = await this.supabase
        .from('new_profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error || !profileData) return null;

      // 2. Pobranie najnowszej wagi z new_weight_logs
      const { data: latestWeightData } = await this.supabase
        .from('new_weight_logs')
        .select('weight')
        .eq('user_id', userId)
        .order('date', { ascending: false })
        .order('logged_at', { ascending: false })
        .limit(1);

      const latestWeight =
        latestWeightData && latestWeightData.length > 0
          ? Number(latestWeightData[0].weight)
          : (profileData.weight ?? undefined);

      // 3. Mapowanie do modelu domeny
      const domainProfile = ProfileMapper.toDomain(profileData, latestWeight);

      this.profile.set(domainProfile);
      return domainProfile;
    } finally {
      this.loading.set(false);
    }
  }

  async saveProfile(profile: Profile): Promise<boolean> {
    this.saving.set(true);
    try {
      const {
        data: { user },
        error: authError
      } = await this.supabase.auth.getUser();
      const userId = profile.id || user?.id;
      if (authError || !userId) return false;

      const profileToSave: Profile = { ...profile, id: userId };

      // 1. Zapisujemy dane profilu w tabeli new_profiles
      const dto = ProfileMapper.toDTO(profileToSave);
      const { error: profileError } = await this.supabase
        .from('new_profiles')
        .update(dto)
        .eq('id', userId);

      if (profileError) {
        console.error('Błąd zapisu profilu:', profileError);
        return false;
      }

      // 2. Jeśli podano wagę, zapisujemy nowy wpis w historii (new_weight_logs)
      if (profileToSave.weight) {
        const now = new Date();
        const todayDate = now.toISOString().split('T')[0];

        const { error: weightError } = await this.supabase.from('new_weight_logs').insert({
          user_id: userId,
          weight: profileToSave.weight,
          date: todayDate,
          logged_at: now.toISOString()
        });

        if (weightError) {
          console.error('Błąd zapisu wagi do new_weight_logs:', weightError);
          return false;
        }
      }

      // 3. Aktualizacja sygnału profilu
      this.profile.set(profileToSave);
      return true;
    } finally {
      this.saving.set(false);
    }
  }

  async logout(): Promise<void> {
    await this.supabase.auth.signOut();
  }

  async updateWeight(newWeight: number): Promise<boolean> {
    const {
      data: { user },
      error: authError
    } = await this.supabase.auth.getUser();
    if (authError || !user) return false;
    const userId = user.id;

    const now = new Date();
    const todayDate = now.toISOString().split('T')[0];

    // 1. Zapisz nowy pomiar w historii
    const { error: logError } = await this.supabase.from('new_weight_logs').insert({
      user_id: userId,
      weight: newWeight,
      date: todayDate,
      logged_at: now.toISOString()
    });

    if (logError) {
      console.error('Błąd zapisu wagi do logów:', logError);
      return false;
    }

    // 2. Aktualizacja profilu
    await this.supabase
      .from('new_profiles')
      .update({ weight: newWeight, updated_at: now.toISOString() })
      .eq('id', userId);

    // 3. Odśwież lokalny sygnał profilu
    const currentProfile = this.profile();
    if (currentProfile) {
      this.profile.set({
        ...currentProfile,
        weight: newWeight
      });
    }

    return true;
  }
}
