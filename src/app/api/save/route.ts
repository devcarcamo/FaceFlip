import { NextRequest, NextResponse } from 'next/server'
import { kvStore } from '@/lib/kv'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { uid, item } = body

    if (!uid || !item) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Store liked item in KV
    await kvStore.lpush(`likes:${uid}`, JSON.stringify(item))

    return NextResponse.json({ 
      ok: true, 
      message: 'Item saved successfully' 
    })
    
  } catch (error) {
    console.error('Error in /api/save:', error)
    return NextResponse.json(
      { error: 'Error saving item' },
      { status: 500 }
    )
  }
}