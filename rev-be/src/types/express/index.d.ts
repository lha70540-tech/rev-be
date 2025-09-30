// Определяем и экспортируем интерфейс здесь

export interface UserPayload extends JwtPayload {
    userId: number;
    email: string;
    role: string | null;
    // Могут быть и другие поля из JWT, если вы их добавляете
}


export interface AuthenticatedUser {
    userId: number;
    email: string;
    role?: string | null;
    // Добавьте другие поля из JWT payload, если нужно
    iat?: number; // Стандартные поля JWT (Issued At)
    exp?: number; // (Expiration Time)
}

// Расширяем глобальное пространство имен Express
declare global {
    namespace Express {
        export interface Request {
            // Используем наш экспортированный интерфейс
            user?: AuthenticatedUser;
        }
    }
}