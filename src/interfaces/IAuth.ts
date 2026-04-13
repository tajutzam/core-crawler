/**
 * Data Transfer Object (DTO) untuk proses Registrasi
 */
export interface RegisterDTO {
    name: string;
    phonenumber: string;
    username: string;
    email: string;
    password: string;
}

/**
 * Data Transfer Object (DTO) untuk proses Login
 */
export interface LoginDTO {
    username: string;
    password: string;
}

/**
 * Data Transfer Object (DTO) untuk proses Verifikasi OTP
 */
export interface VerifyOtpDTO {
    phonenumber: string;
    otp: string;
}

/**
 * Interface untuk Response Token (digunakan di Login & Refresh)
 */
export interface TokenResponse {
    accessToken: string;
    refreshToken: string;
}

/**
 * Interface untuk Payload JWT (jika diperlukan untuk typing di helper JWT)
 */
export interface JwtPayload {
    phonenumber: string;
    iat?: number;
    exp?: number;
}