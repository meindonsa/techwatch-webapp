<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { UserService } from '@/shared/api/UserService.ts'
import { useUserStore } from '@/core/stores/user.ts'
import Button from '@/shared/components/Button.vue'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const status = ref<'loading' | 'success' | 'error'>('loading')

// L'email contient /verify-email?token=<lien à usage unique, valable 24 h>
onMounted(async () => {
  const token = route.query.token

  if (typeof token !== 'string' || !token) {
    status.value = 'error'
    return
  }

  try {
    await UserService.verifyEmail(token)
    status.value = 'success'
    // Met à jour l'utilisateur en session pour faire disparaître le rappel du profil
    if (userStore.isAuthenticated && userStore.user) {
      userStore.user = { ...userStore.user, email_verified_at: new Date().toISOString() }
    }
  } catch {
    status.value = 'error'
  }
})

function goNext() {
  router.replace(userStore.isAuthenticated ? '/' : { name: 'login' })
}
</script>

<template>
  <div class="flex items-center justify-center min-h-screen bg-[#12151C] p-6">
    <div
      class="flex flex-col items-center gap-4 text-center max-w-[360px]"
      role="status"
      aria-live="polite"
    >
      <template v-if="status === 'loading'">
        <div
          class="w-8 h-8 rounded-full border-2 border-border border-t-accent animate-spin"
          aria-hidden="true"
        ></div>
        <p class="text-[#8B93A7] text-[13.5px]">Confirmation de ton email…</p>
      </template>

      <template v-else-if="status === 'success'">
        <h1 class="font-serif text-[22px] font-medium text-text">Email confirmé</h1>
        <p class="text-[#8B93A7] text-[13.5px]">Merci, ton adresse email est bien confirmée.</p>
        <Button :label="userStore.isAuthenticated ? 'Continuer' : 'Se connecter'" @click="goNext" />
      </template>

      <template v-else>
        <h1 class="font-serif text-[22px] font-medium text-text">Lien invalide</h1>
        <p class="text-[#8B93A7] text-[13.5px]">
          Ce lien a expiré ou a déjà été utilisé. Connecte-toi, puis demande un nouveau lien depuis
          ton profil.
        </p>
        <Button label="Retour" severity="outline" @click="goNext" />
      </template>
    </div>
  </div>
</template>
