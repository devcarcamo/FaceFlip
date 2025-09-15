/**
 * @jest-environment node
 */

import { describe, it, expect } from '@jest/globals'
import bcrypt from 'bcryptjs'

// Test the password hashing functions
describe('Password Hashing', () => {
  it('should hash passwords correctly', async () => {
    const password = 'testPassword123'
    const hashedPassword = await bcrypt.hash(password, 12)
    
    expect(hashedPassword).toBeDefined()
    expect(hashedPassword).not.toBe(password)
    expect(hashedPassword.length).toBeGreaterThan(50) // bcrypt hashes are typically 60 chars
  })

  it('should verify passwords correctly', async () => {
    const password = 'testPassword123'
    const wrongPassword = 'wrongPassword'
    const hashedPassword = await bcrypt.hash(password, 12)
    
    const isValidCorrect = await bcrypt.compare(password, hashedPassword)
    const isValidWrong = await bcrypt.compare(wrongPassword, hashedPassword)
    
    expect(isValidCorrect).toBe(true)
    expect(isValidWrong).toBe(false)
  })

  it('should generate different hashes for the same password', async () => {
    const password = 'testPassword123'
    const hash1 = await bcrypt.hash(password, 12)
    const hash2 = await bcrypt.hash(password, 12)
    
    expect(hash1).not.toBe(hash2)
    
    // But both should verify correctly
    expect(await bcrypt.compare(password, hash1)).toBe(true)
    expect(await bcrypt.compare(password, hash2)).toBe(true)
  })

  it('should handle empty passwords', async () => {
    const emptyPassword = ''
    const hashedPassword = await bcrypt.hash(emptyPassword, 12)
    
    expect(hashedPassword).toBeDefined()
    expect(await bcrypt.compare('', hashedPassword)).toBe(true)
    expect(await bcrypt.compare('notEmpty', hashedPassword)).toBe(false)
  })

  it('should validate password strength requirements', () => {
    const validPasswords = [
      'password123',
      'mySecurePass',
      '123456',
      'abcdef'
    ]
    
    const invalidPasswords = [
      '',
      '12345',
      'abc',
      'a'
    ]
    
    validPasswords.forEach(password => {
      expect(password.length >= 6).toBe(true)
    })
    
    invalidPasswords.forEach(password => {
      expect(password.length >= 6).toBe(false)
    })
  })
})