<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useUserStore } from '@/core/stores/user.ts'
import { UserService, type OAuthAccountsResponse } from '@/shared/api/UserService.ts'
import LinkedAccounts from '@/features/user/LinkedAccounts.vue'
import Button from '@/shared/components/Button.vue'
import { useRouter } from 'vue-router'

const userStore = useUserStore()
const router = useRouter()

const profile = ref(userStore.user)
const fullName = ref(userStore.user?.full_name || '')
const isEditingName = ref(false)
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const isUpdating = ref(false)
const isDeleting = ref(false)
const message = ref({ type: '', text: '' })
const oauthAccounts = ref<OAuthAccountsResponse | null>(null)
const oauthFailed = ref(false)
const isResending = ref(false)
const verificationMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

// `null` = email non confirmé ; `undefined` (ancienne API) = pas d'information, on n'affiche rien
const emailUnverified = computed(() => profile.value?.email_verified_at === null)

const passwordStrength = computed(() => {
  const pwd = newPassword.value
  const checks = {
    length: pwd.length >= 12,
    upper: /[A-Z]/.test(pwd),
    lower: /[a-z]/.test(pwd),
    digit: /[0-9]/.test(pwd),
    special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd),
  }
  const score = Object.values(checks).filter(Boolean).length
  return { checks, score, isValid: score === 5 }
})

async function fetchProfile() {
  try {
    const { data } = await UserService.getProfile()
    profile.value = data
    userStore.user = data
    fullName.value = data.full_name || ''
  } catch (e) {
    console.error('Error fetching profile:', e)
  }
}

async function fetchOAuthAccounts() {
  try {
    const { data } = await UserService.getOAuthAccounts()
    oauthAccounts.value = data
    oauthFailed.value = false
  } catch (e) {
    console.error('Error fetching linked accounts:', e)
    oauthFailed.value = true
  }
}

async function handleResendVerification() {
  isResending.value = true
  verificationMessage.value = null
  try {
    await UserService.resendVerificationEmail()
    verificationMessage.value = { type: 'success', text: 'Lien envoyé, vérifie ta boîte mail.' }
  } catch (e: any) {
    if (e.response?.data?.code === 'already_verified') {
      await fetchProfile()
      return
    }
    verificationMessage.value = {
      type: 'error',
      text: e.response?.data?.error || "Impossible d'envoyer l'email pour le moment.",
    }
  } finally {
    isResending.value = false
  }
}

async function handleUpdateName() {
  isUpdating.value = true
  message.value = { type: '', text: '' }

  try {
    const { data } = await UserService.updateProfile({ full_name: fullName.value })
    profile.value = data
    userStore.user = data
    message.value = { type: 'success', text: 'Nom mis à jour avec succès !' }
    isEditingName.value = false
  } catch (e: any) {
    message.value = { type: 'error', text: e.response?.data?.error || 'Une erreur est survenue.' }
  } finally {
    isUpdating.value = false
  }
}

async function handleUpdatePassword() {
  // Validate new password against API requirements
  const pwd = newPassword.value
  const checks = {
    length: pwd.length >= 12,
    upper: /[A-Z]/.test(pwd),
    lower: /[a-z]/.test(pwd),
    digit: /[0-9]/.test(pwd),
    special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd),
  }

  if (!checks.length) {
    message.value = {
      type: 'error',
      text: 'Le nouveau mot de passe doit contenir au moins 12 caractères.',
    }
    return
  }
  if (!checks.upper || !checks.lower || !checks.digit || !checks.special) {
    message.value = {
      type: 'error',
      text: 'Le mot de passe doit contenir : 1 majuscule, 1 minuscule, 1 chiffre, 1 caractère spécial.',
    }
    return
  }

  if (newPassword.value !== confirmPassword.value) {
    message.value = {
      type: 'error',
      text: 'Les mots de passe de confirmation ne correspondent pas.',
    }
    return
  }

  if (!currentPassword.value) {
    message.value = { type: 'error', text: 'Le mot de passe actuel est requis.' }
    return
  }

  isUpdating.value = true
  message.value = { type: '', text: '' }

  try {
    await UserService.updatePassword({
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
    })
    message.value = { type: 'success', text: 'Mot de passe mis à jour avec succès !' }
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
  } catch (e: any) {
    message.value = { type: 'error', text: e.response?.data?.error || 'Une erreur est survenue.' }
  } finally {
    isUpdating.value = false
  }
}

async function handleDeleteAccount() {
  if (!confirm('Êtes-vous sûr de vouloir supprimer votre compte ? Cette action est irréversible.'))
    return

  isDeleting.value = true
  try {
    await UserService.deleteAccount()
    await userStore.logout()
    router.push('/login')
  } catch (e: any) {
    alert(e.response?.data?.error || 'Erreur lors de la suppression du compte.')
  } finally {
    isDeleting.value = false
  }
}

onMounted(() => {
  fetchProfile()
  fetchOAuthAccounts()
})
</script>

<template>
  <div class="max-w-[560px] mx-auto py-8 px-5">
    <!-- Profile Header -->
    <div class="flex items-center gap-3.5 mb-8">
      <div
        class="w-[52px] h-[52px] rounded-full bg-accent flex items-center justify-center text-lg font-semibold text-bg shrink-0"
      >
        {{ profile?.username?.substring(0, 2).toUpperCase() || '??' }}
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 mb-1">
          <h1 class="font-serif text-[22px] font-medium leading-tight truncate">
            {{ profile?.username }}
          </h1>
        </div>
        <div v-if="isEditingName" class="flex items-center gap-2">
          <input
            v-model="fullName"
            type="text"
            class="flex-1 bg-bg border border-border rounded-lg px-4 py-2 text-sm text-text focus:ring-1 focus:ring-accent outline-none transition-all"
            placeholder="Nom complet"
          />
          <Button
            class="shrink-0"
            :disabled="isUpdating || !fullName.trim()"
            @click="handleUpdateName"
            :label="isUpdating ? 'Enregistrement...' : 'Valider'"
          />
          <Button
            class="shrink-0"
            severity="outline"
            @click="isEditingName = false"
            :label="'Annuler'"
            :disabled="isUpdating"
          />
        </div>
        <div v-else class="flex items-center gap-2">
          <p class="text-text-muted text-[13px] truncate flex-1">
            {{ fullName || 'Nom non défini' }}
          </p>
          <Button
            class="shrink-0"
            severity="outline"
            size="sm"
            @click="isEditingName = true"
            :label="'Modifier'"
          />
        </div>
        <p class="text-text-muted text-[13px] mt-0.5">
          Membre depuis
          {{ profile?.created_at ? new Date(profile.created_at).getFullYear() : '2026' }}
        </p>
      </div>
    </div>

    <!-- Email verification -->
    <div v-if="emailUnverified" class="mb-8 p-4 rounded-xl bg-surface border border-border">
      <div class="flex items-center justify-between gap-4">
        <div class="min-w-0">
          <div class="text-sm font-medium text-text">Email non confirmé</div>
          <div class="text-xs text-text-muted leading-relaxed">
            Confirme {{ profile?.email }} avec le lien reçu à l'inscription pour sécuriser ton
            compte.
          </div>
        </div>
        <Button
          class="shrink-0"
          severity="outline"
          :disabled="isResending"
          :label="isResending ? 'Envoi...' : 'Renvoyer le lien'"
          @click="handleResendVerification"
        />
      </div>
      <p
        v-if="verificationMessage"
        :class="[
          'text-xs mt-3',
          verificationMessage.type === 'success' ? 'text-green-500' : 'text-red-500',
        ]"
      >
        {{ verificationMessage.text }}
      </p>
    </div>

    <!-- Settings Sections -->
    <div class="space-y-10">
      <!-- Password Section -->
      <section>
        <h2 class="text-sm font-semibold text-text mb-4">Mot de passe</h2>
        <div
          v-if="oauthAccounts?.hasPassword === false"
          class="p-6 rounded-xl bg-surface border border-border"
        >
          <p class="text-xs text-text-muted leading-relaxed">
            Ton compte utilise Google ou GitHub et n'a pas de mot de passe. Pour en définir un,
            déconnecte-toi puis utilise « Mot de passe oublié » sur la page de connexion.
          </p>
        </div>
        <div v-else class="p-6 rounded-xl bg-surface border border-border space-y-4">
          <div class="space-y-1.5">
            <label class="text-xs font-medium text-text-faint uppercase tracking-wider"
              >Mot de passe actuel</label
            >
            <input
              v-model="currentPassword"
              type="password"
              placeholder="••••••••"
              class="w-full bg-bg border border-border rounded-lg px-4 py-2.5 text-sm text-text focus:ring-1 focus:ring-accent outline-none transition-all"
            />
          </div>
          <div class="space-y-1.5">
            <label class="text-xs font-medium text-text-faint uppercase tracking-wider"
              >Nouveau mot de passe</label
            >
            <input
              v-model="newPassword"
              type="password"
              placeholder="12 caractères minimum"
              class="w-full bg-bg border border-border rounded-lg px-4 py-2.5 text-sm text-text focus:ring-1 focus:ring-accent outline-none transition-all"
            />
            <!-- Password strength indicator -->
            <div v-if="newPassword" class="space-y-1.5">
              <div class="flex gap-1 h-2">
                <div
                  v-for="(_, i) in 5"
                  :key="i"
                  class="flex-1 rounded transition-colors"
                  :class="[
                    passwordStrength.score > i ? 'bg-[#FF7A33]' : 'bg-[#2D323F]',
                    passwordStrength.score === 5 && i === 4 ? 'bg-green-500' : '',
                  ]"
                />
              </div>
              <div class="flex flex-wrap gap-1.5 text-[11px] text-[#8B93A7]">
                <span :class="passwordStrength.checks.length ? 'text-[#FF7A33]' : 'text-[#8B93A7]'"
                  >12+ caractères</span
                >
                <span :class="passwordStrength.checks.upper ? 'text-[#FF7A33]' : 'text-[#8B93A7]'"
                  >Majuscule</span
                >
                <span :class="passwordStrength.checks.lower ? 'text-[#FF7A33]' : 'text-[#8B93A7]'"
                  >Minuscule</span
                >
                <span :class="passwordStrength.checks.digit ? 'text-[#FF7A33]' : 'text-[#8B93A7]'"
                  >Chiffre</span
                >
                <span :class="passwordStrength.checks.special ? 'text-[#FF7A33]' : 'text-[#8B93A7]'"
                  >Spécial</span
                >
              </div>
              <p v-if="!passwordStrength.isValid" class="text-red-400 text-[11px]">
                Le mot de passe doit contenir : 12+ caractères, 1 majuscule, 1 minuscule, 1 chiffre,
                1 caractère spécial
              </p>
            </div>
          </div>
          <div class="space-y-1.5">
            <label class="text-xs font-medium text-text-faint uppercase tracking-wider"
              >Confirmer le nouveau mot de passe</label
            >
            <input
              v-model="confirmPassword"
              type="password"
              placeholder="••••••••"
              class="w-full bg-bg border border-border rounded-lg px-4 py-2.5 text-sm text-text focus:ring-1 focus:ring-accent outline-none transition-all"
            />
          </div>

          <Button
            class="w-full mt-2"
            :disabled="isUpdating"
            @click="handleUpdatePassword"
            :label="isUpdating ? 'Mise à jour...' : 'Mettre à jour le mot de passe'"
          />

          <p
            v-if="message.text"
            :class="[
              'text-xs mt-3 text-center',
              message.type === 'success' ? 'text-green-500' : 'text-red-500',
            ]"
          >
            {{ message.text }}
          </p>
        </div>
      </section>

      <!-- Linked accounts Section -->
      <LinkedAccounts
        :accounts="oauthAccounts"
        :failed="oauthFailed"
        @refresh="fetchOAuthAccounts"
      />

      <!-- Session Section -->
      <section>
        <h2 class="text-sm font-semibold text-text mb-4">Session</h2>
        <div class="p-6 rounded-xl bg-surface border border-border">
          <div class="flex items-center justify-between gap-4">
            <div class="min-w-0">
              <div class="text-sm font-medium text-text">Déconnexion</div>
              <div class="text-xs text-text-muted truncate">
                Termine ta session sur cet appareil
              </div>
            </div>
            <Button
              label="Se déconnecter"
              severity="outline"
              @click="userStore.logout()"
              class="shrink-0"
            />
          </div>
        </div>
      </section>

      <!-- Danger Zone -->
      <section>
        <h2 class="text-sm font-semibold text-text mb-4">Zone sensible</h2>
        <div class="p-6 rounded-xl bg-surface border border-border border-l-red-500 border-l-4">
          <div class="text-sm font-medium text-text mb-2">Supprimer mon compte</div>
          <p class="text-xs text-text-muted mb-6 leading-relaxed">
            Cette action est définitive : tes sources, articles lus et session seront supprimés.
            Impossible à annuler.
          </p>
          <Button
            :label="isDeleting ? 'Suppression...' : 'Supprimer mon compte'"
            severity="danger"
            :disabled="isDeleting"
            @click="handleDeleteAccount"
          />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped></style>
