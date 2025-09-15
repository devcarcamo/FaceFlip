// OpenAI response validation service
export interface OpenAILookResponse {
  id?: string
  desc?: string
  description?: string
  keywords?: string
  tags?: string
  commission?: string | number
  imageUrl?: string
  image?: string
  affiliateUrl?: string
  url?: string
  price?: string | number
  brand?: string
  category?: string
}

export interface ValidatedLook {
  id: string
  desc: string
  keywords: string
  commission: number
  imageUrl: string
  affiliateUrl: string
  price?: number
  brand?: string
  category?: string
}

export interface ValidationResult {
  isValid: boolean
  validLooks: ValidatedLook[]
  errors: string[]
  warnings: string[]
  originalCount: number
  validCount: number
}

export class OpenAIValidator {
  private static readonly MIN_DESCRIPTION_LENGTH = 10
  private static readonly MAX_DESCRIPTION_LENGTH = 200
  private static readonly MIN_KEYWORDS_COUNT = 2
  private static readonly MAX_COMMISSION = 0.5 // 50%
  private static readonly MIN_COMMISSION = 0.01 // 1%

  /**
   * Validate an array of looks from OpenAI response
   */
  static validateLooksResponse(response: any): ValidationResult {
    const result: ValidationResult = {
      isValid: false,
      validLooks: [],
      errors: [],
      warnings: [],
      originalCount: 0,
      validCount: 0
    }

    try {
      // Check if response is an array
      if (!Array.isArray(response)) {
        result.errors.push('Response is not an array')
        return result
      }

      result.originalCount = response.length

      if (response.length === 0) {
        result.errors.push('Response array is empty')
        return result
      }

      if (response.length > 20) {
        result.warnings.push(`Response contains ${response.length} looks, which is unusually high`)
      }

      // Validate each look
      response.forEach((look, index) => {
        const lookValidation = this.validateSingleLook(look, index)
        
        if (lookValidation.isValid && lookValidation.validatedLook) {
          result.validLooks.push(lookValidation.validatedLook)
        } else {
          result.errors.push(...lookValidation.errors.map(err => `Look ${index}: ${err}`))
          result.warnings.push(...lookValidation.warnings.map(warn => `Look ${index}: ${warn}`))
        }
      })

      result.validCount = result.validLooks.length
      result.isValid = result.validCount > 0

      // Add summary warnings
      if (result.validCount < result.originalCount) {
        const invalidCount = result.originalCount - result.validCount
        result.warnings.push(`${invalidCount} out of ${result.originalCount} looks were invalid and filtered out`)
      }

      if (result.validCount === 0) {
        result.errors.push('No valid looks found in response')
      }

      console.log(`[OPENAI-VALIDATOR] Validated ${result.originalCount} looks, ${result.validCount} valid, ${result.errors.length} errors, ${result.warnings.length} warnings`)

      return result

    } catch (error) {
      result.errors.push(`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`)
      return result
    }
  }

  /**
   * Validate a single look object
   */
  private static validateSingleLook(look: any, index: number): {
    isValid: boolean
    validatedLook?: ValidatedLook
    errors: string[]
    warnings: string[]
  } {
    const errors: string[] = []
    const warnings: string[] = []

    if (!look || typeof look !== 'object') {
      return {
        isValid: false,
        errors: ['Look is not a valid object'],
        warnings: []
      }
    }

    // Validate and extract ID
    const id = this.validateId(look, index)
    if (!id.isValid) {
      errors.push(...id.errors)
    }

    // Validate and extract description
    const desc = this.validateDescription(look)
    if (!desc.isValid) {
      errors.push(...desc.errors)
    } else if (desc.warnings.length > 0) {
      warnings.push(...desc.warnings)
    }

    // Validate and extract keywords
    const keywords = this.validateKeywords(look)
    if (!keywords.isValid) {
      errors.push(...keywords.errors)
    } else if (keywords.warnings.length > 0) {
      warnings.push(...keywords.warnings)
    }

    // Validate and extract commission
    const commission = this.validateCommission(look)
    if (!commission.isValid) {
      errors.push(...commission.errors)
    } else if (commission.warnings.length > 0) {
      warnings.push(...commission.warnings)
    }

    // Validate and extract image URL
    const imageUrl = this.validateImageUrl(look)
    if (!imageUrl.isValid) {
      errors.push(...imageUrl.errors)
    } else if (imageUrl.warnings.length > 0) {
      warnings.push(...imageUrl.warnings)
    }

    // Validate and extract affiliate URL
    const affiliateUrl = this.validateAffiliateUrl(look)
    if (!affiliateUrl.isValid) {
      errors.push(...affiliateUrl.errors)
    } else if (affiliateUrl.warnings.length > 0) {
      warnings.push(...affiliateUrl.warnings)
    }

    // Validate optional fields
    const price = this.validatePrice(look)
    const brand = this.validateBrand(look)
    const category = this.validateCategory(look)

    if (errors.length > 0) {
      return {
        isValid: false,
        errors,
        warnings
      }
    }

    // Create validated look object
    const validatedLook: ValidatedLook = {
      id: id.value!,
      desc: desc.value!,
      keywords: keywords.value!,
      commission: commission.value!,
      imageUrl: imageUrl.value!,
      affiliateUrl: affiliateUrl.value!
    }

    // Add optional fields if valid
    if (price.isValid && price.value !== undefined) {
      validatedLook.price = price.value
    }
    if (brand.isValid && brand.value) {
      validatedLook.brand = brand.value
    }
    if (category.isValid && category.value) {
      validatedLook.category = category.value
    }

    return {
      isValid: true,
      validatedLook,
      errors: [],
      warnings
    }
  }

  private static validateId(look: any, index: number): { isValid: boolean; value?: string; errors: string[] } {
    const id = look.id || look.lookId || `generated-${index + 1}-${Date.now()}`
    
    if (typeof id !== 'string') {
      return {
        isValid: false,
        errors: ['ID must be a string']
      }
    }

    if (id.length === 0) {
      return {
        isValid: false,
        errors: ['ID cannot be empty']
      }
    }

    return {
      isValid: true,
      value: id,
      errors: []
    }
  }

  private static validateDescription(look: any): { isValid: boolean; value?: string; errors: string[]; warnings: string[] } {
    const desc = look.desc || look.description || look.title
    const errors: string[] = []
    const warnings: string[] = []

    if (!desc) {
      return {
        isValid: false,
        errors: ['Description is required'],
        warnings: []
      }
    }

    if (typeof desc !== 'string') {
      return {
        isValid: false,
        errors: ['Description must be a string'],
        warnings: []
      }
    }

    const trimmedDesc = desc.trim()

    if (trimmedDesc.length < this.MIN_DESCRIPTION_LENGTH) {
      return {
        isValid: false,
        errors: [`Description too short (minimum ${this.MIN_DESCRIPTION_LENGTH} characters)`],
        warnings: []
      }
    }

    if (trimmedDesc.length > this.MAX_DESCRIPTION_LENGTH) {
      warnings.push(`Description is quite long (${trimmedDesc.length} characters)`)
    }

    // Check for suspicious content
    const suspiciousPatterns = [
      /\b(test|example|placeholder|lorem ipsum)\b/i,
      /\b(xxx|undefined|null)\b/i,
      /^[^a-zA-Z]*$/
    ]

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(trimmedDesc)) {
        warnings.push('Description contains suspicious content')
        break
      }
    }

    return {
      isValid: true,
      value: trimmedDesc,
      errors: [],
      warnings
    }
  }

  private static validateKeywords(look: any): { isValid: boolean; value?: string; errors: string[]; warnings: string[] } {
    const keywords = look.keywords || look.tags
    const errors: string[] = []
    const warnings: string[] = []

    if (!keywords) {
      return {
        isValid: false,
        errors: ['Keywords are required'],
        warnings: []
      }
    }

    let keywordString: string
    if (Array.isArray(keywords)) {
      keywordString = keywords.join(',')
    } else if (typeof keywords === 'string') {
      keywordString = keywords
    } else {
      return {
        isValid: false,
        errors: ['Keywords must be a string or array'],
        warnings: []
      }
    }

    const trimmedKeywords = keywordString.trim()
    const keywordArray = trimmedKeywords.split(',').map(k => k.trim()).filter(k => k.length > 0)

    if (keywordArray.length < this.MIN_KEYWORDS_COUNT) {
      return {
        isValid: false,
        errors: [`At least ${this.MIN_KEYWORDS_COUNT} keywords are required`],
        warnings: []
      }
    }

    if (keywordArray.length > 20) {
      warnings.push(`Many keywords provided (${keywordArray.length}), consider reducing for better performance`)
    }

    return {
      isValid: true,
      value: keywordArray.join(','),
      errors: [],
      warnings
    }
  }

  private static validateCommission(look: any): { isValid: boolean; value?: number; errors: string[]; warnings: string[] } {
    const commission = look.commission
    const errors: string[] = []
    const warnings: string[] = []

    if (commission === undefined || commission === null) {
      return {
        isValid: true,
        value: 0.08, // Default 8%
        errors: [],
        warnings: ['No commission specified, using default 8%']
      }
    }

    let commissionNumber: number
    if (typeof commission === 'string') {
      // Handle percentage strings like "10%" or "0.10"
      const cleanCommission = commission.replace('%', '').trim()
      commissionNumber = parseFloat(cleanCommission)
      
      if (commission.includes('%')) {
        commissionNumber = commissionNumber / 100 // Convert percentage to decimal
      }
    } else if (typeof commission === 'number') {
      commissionNumber = commission
    } else {
      return {
        isValid: false,
        errors: ['Commission must be a number or string'],
        warnings: []
      }
    }

    if (isNaN(commissionNumber)) {
      return {
        isValid: false,
        errors: ['Commission is not a valid number'],
        warnings: []
      }
    }

    if (commissionNumber < 0) {
      return {
        isValid: false,
        errors: ['Commission cannot be negative'],
        warnings: []
      }
    }

    if (commissionNumber > 1 && commissionNumber <= 100) {
      // Assume it's a percentage, convert to decimal
      commissionNumber = commissionNumber / 100
      warnings.push('Commission appears to be a percentage, converted to decimal')
    }

    if (commissionNumber > this.MAX_COMMISSION) {
      warnings.push(`Commission is very high (${(commissionNumber * 100).toFixed(1)}%)`)
    }

    if (commissionNumber < this.MIN_COMMISSION) {
      warnings.push(`Commission is very low (${(commissionNumber * 100).toFixed(1)}%)`)
    }

    return {
      isValid: true,
      value: commissionNumber,
      errors: [],
      warnings
    }
  }

  private static validateImageUrl(look: any): { isValid: boolean; value?: string; errors: string[]; warnings: string[] } {
    const imageUrl = look.imageUrl || look.image || look.img
    const errors: string[] = []
    const warnings: string[] = []

    if (!imageUrl) {
      return {
        isValid: false,
        errors: ['Image URL is required'],
        warnings: []
      }
    }

    if (typeof imageUrl !== 'string') {
      return {
        isValid: false,
        errors: ['Image URL must be a string'],
        warnings: []
      }
    }

    const trimmedUrl = imageUrl.trim()

    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
      return {
        isValid: false,
        errors: ['Image URL must start with http:// or https://'],
        warnings: []
      }
    }

    // Check for placeholder URLs
    const placeholderPatterns = [
      /placeholder/i,
      /example\.com/i,
      /via\.placeholder/i,
      /lorempixel/i
    ]

    for (const pattern of placeholderPatterns) {
      if (pattern.test(trimmedUrl)) {
        warnings.push('Image URL appears to be a placeholder')
        break
      }
    }

    return {
      isValid: true,
      value: trimmedUrl,
      errors: [],
      warnings
    }
  }

  private static validateAffiliateUrl(look: any): { isValid: boolean; value?: string; errors: string[]; warnings: string[] } {
    const affiliateUrl = look.affiliateUrl || look.url || look.link
    const errors: string[] = []
    const warnings: string[] = []

    if (!affiliateUrl) {
      return {
        isValid: false,
        errors: ['Affiliate URL is required'],
        warnings: []
      }
    }

    if (typeof affiliateUrl !== 'string') {
      return {
        isValid: false,
        errors: ['Affiliate URL must be a string'],
        warnings: []
      }
    }

    const trimmedUrl = affiliateUrl.trim()

    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
      return {
        isValid: false,
        errors: ['Affiliate URL must start with http:// or https://'],
        warnings: []
      }
    }

    // Check for placeholder URLs
    if (trimmedUrl.includes('example.com')) {
      warnings.push('Affiliate URL appears to be a placeholder')
    }

    return {
      isValid: true,
      value: trimmedUrl,
      errors: [],
      warnings
    }
  }

  private static validatePrice(look: any): { isValid: boolean; value?: number; errors: string[]; warnings: string[] } {
    const price = look.price
    const warnings: string[] = []

    if (price === undefined || price === null) {
      return { isValid: true, warnings: [] }
    }

    let priceNumber: number
    if (typeof price === 'string') {
      // Handle price strings like "$29.99" or "29.99"
      const cleanPrice = price.replace(/[$€£¥,]/g, '').trim()
      priceNumber = parseFloat(cleanPrice)
    } else if (typeof price === 'number') {
      priceNumber = price
    } else {
      return {
        isValid: true, // Price is optional, so invalid price doesn't fail validation
        warnings: ['Price format not recognized, ignoring']
      }
    }

    if (isNaN(priceNumber) || priceNumber < 0) {
      return {
        isValid: true,
        warnings: ['Invalid price value, ignoring']
      }
    }

    if (priceNumber > 10000) {
      warnings.push('Price seems very high')
    }

    return {
      isValid: true,
      value: priceNumber,
      errors: [],
      warnings
    }
  }

  private static validateBrand(look: any): { isValid: boolean; value?: string; errors: string[]; warnings: string[] } {
    const brand = look.brand
    
    if (!brand || typeof brand !== 'string') {
      return { isValid: true, warnings: [] }
    }

    const trimmedBrand = brand.trim()
    if (trimmedBrand.length === 0) {
      return { isValid: true, warnings: [] }
    }

    return {
      isValid: true,
      value: trimmedBrand,
      errors: [],
      warnings: []
    }
  }

  private static validateCategory(look: any): { isValid: boolean; value?: string; errors: string[]; warnings: string[] } {
    const category = look.category
    
    if (!category || typeof category !== 'string') {
      return { isValid: true, warnings: [] }
    }

    const trimmedCategory = category.trim()
    if (trimmedCategory.length === 0) {
      return { isValid: true, warnings: [] }
    }

    return {
      isValid: true,
      value: trimmedCategory,
      errors: [],
      warnings: []
    }
  }
}