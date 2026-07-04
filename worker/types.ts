export type AppBindings = {
  DB: D1Database;
  IMAGES: R2Bucket;
  ASSETS: Fetcher;
  APP_ENV: string;
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: "tenant" | "host" | "admin";
};

export type AppEnv = {
  Bindings: AppBindings;
  Variables: {
    user: AuthUser;
  };
};
