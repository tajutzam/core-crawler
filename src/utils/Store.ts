import { AsyncLocalStorage } from "async_hooks";

interface UserContext {
    userId: string;
    ip: string;
    userAgent?: string;
    email?: string;
}

export const authStore = new AsyncLocalStorage<UserContext>();