/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_DATABASE_ID?: string;
  readonly VITE_QENGINE_REQUIRE_USER_AUTH?: string;
  readonly VITE_QENGINE_API_BASE_URL?: string;
  readonly VITE_LOCAL_AI_MODE?: string;
  readonly VITE_LOCAL_DIFFUSION_URL?: string;
  readonly VITE_LOCAL_DIFFUSION_DEFAULT_STEPS?: string;
  readonly VITE_LOCAL_DIFFUSION_MAX_SIZE?: string;
  readonly VITE_LOCAL_AI_MEMORY_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
