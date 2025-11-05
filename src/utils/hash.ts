import * as bcrypt from 'bcryptjs';

/**
 * Production-ready password hashing utilities
 * Uses bcryptjs with secure salt rounds for password security
 */

// Configuration constants
const SALT_ROUNDS = 12; // Recommended for production (balance of security vs performance)
const MIN_PASSWORD_LENGTH = 6;

/**
 * Hash a plain text password using bcrypt with salt
 * @param password - Plain text password to hash
 * @returns Promise<string> - Hashed password
 * @throws Error if password is invalid or hashing fails
 */
export const hashPassword = async (password: string): Promise<string> => {
  try {
    // Input validation
    if (!password || typeof password !== 'string') {
      throw new Error('Password must be a non-empty string');
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long`);
    }

    // Hash password with salt
    return await bcrypt.hash(password, SALT_ROUNDS);
  } catch (error) {
    throw new Error(`Password hashing failed: ${error.message}`);
  }
};

/**
 * Compare plain text password with hashed password
 * @param password - Plain text password to verify
 * @param hashedPassword - Hashed password from database
 * @returns Promise<boolean> - True if passwords match, false otherwise
 * @throws Error if comparison fails
 */
export const comparePassword = async (
  password: string,
  hashedPassword: string,
): Promise<boolean> => {
  try {
    // Input validation
    if (!password || typeof password !== 'string') {
      throw new Error('Password must be a non-empty string');
    }

    if (!hashedPassword || typeof hashedPassword !== 'string') {
      throw new Error('Hashed password must be a non-empty string');
    }

    // Compare passwords
    return await bcrypt.compare(password, hashedPassword);
  } catch (error) {
    throw new Error(`Password comparison failed: ${error.message}`);
  }
};

/**
 * Generate a random salt (utility function for advanced use cases)
 * @param rounds - Number of salt rounds (default: SALT_ROUNDS)
 * @returns Promise<string> - Generated salt
 */
export const generateSalt = async (rounds: number = SALT_ROUNDS): Promise<string> => {
  try {
    return await bcrypt.genSalt(rounds);
  } catch (error) {
    throw new Error(`Salt generation failed: ${error.message}`);
  }
};
