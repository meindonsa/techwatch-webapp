import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../../features/home/HomeView.vue'
import { useUserStore } from '@/core/stores/user.ts'
import Main from '@/core/layouts/Main.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/features/auth/Login.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/features/auth/Register.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/forgot-password',
      name: 'forgotPassword',
      component: () => import('@/features/auth/ForgotPassword.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/reset-password',
      name: 'resetPassword',
      component: () => import('@/features/auth/ResetPassword.vue'),
      meta: { requiresAuth: false },
    },
    {
      path: '/oauth/callback',
      name: 'oauthCallback',
      component: () => import('@/features/auth/OAuthCallback.vue'),
      meta: { requiresAuth: false },
    },
    {
      // Accessible connecté ou non : le lien reçu par email doit fonctionner dans les deux cas
      path: '/verify-email',
      name: 'verifyEmail',
      component: () => import('@/features/auth/VerifyEmail.vue'),
      meta: { requiresAuth: false, allowAuthenticated: true },
    },
    {
      path: '/',
      component: Main,
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'home',
          component: HomeView,
          meta: { requiresAuth: true },
        },
        {
          path: 'articles',
          name: 'articles',
          props: true,
          component: () => import('@/features/articles/Articles.vue'),
          meta: { requiresAuth: true },
        },
        {
          path: 'article/:id',
          name: 'article',
          props: true,
          component: () => import('@/features/articles/Article.vue'),
          meta: { requiresAuth: true },
        },
        {
          path: 'profile',
          name: 'profile',
          component: () => import('@/features/user/ProfileView.vue'),
          meta: { requiresAuth: true },
        },
      ],
    },
  ],
})

router.beforeEach((to, from, next) => {
  const userStore = useUserStore()
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth)
  
  if (requiresAuth && !userStore.isAuthenticated) {
    if (to.name !== 'login') {
      next({ name: 'login' })
    } else {
      next()
    }
  } else if (!requiresAuth && userStore.isAuthenticated && !to.meta.allowAuthenticated) {
    if (to.name !== 'home') {
      next({ name: 'home' })
    } else {
      next()
    }
  } else {
    next()
  }
})

export default router
