import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

export async function POST(req) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!file || typeof file === 'string') {
      return NextResponse.json(
        { success: false, error: 'No image file provided.' },
        { status: 400 }
      );
    }

    // Check mime-type
    if (!file.type || !file.type.startsWith('image/')) {
      return NextResponse.json(
        { success: false, error: 'Invalid file type. Only image files (JPEG, PNG, WebP, GIF, SVG) are allowed.' },
        { status: 400 }
      );
    }

    // Check file size (5MB limit)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { success: false, error: 'Image file size exceeds the 5MB limit.' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Create public/uploads folder if it doesn't exist
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    await mkdir(uploadsDir, { recursive: true });

    // Clean filename and generate unique name
    const sanitizeName = (file.name || 'uploaded_image').replace(/[^a-zA-Z0-9.-]/g, '_');
    const ext = path.extname(sanitizeName) || '.jpg';
    const baseName = path.basename(sanitizeName, ext);
    const fileName = `${baseName}_${Date.now()}${ext}`;
    const filePath = path.join(uploadsDir, fileName);

    await writeFile(filePath, buffer);

    const imageUrl = `/uploads/${fileName}`;

    return NextResponse.json({
      success: true,
      url: imageUrl,
      message: 'Photo uploaded successfully!'
    });
  } catch (err) {
    console.error('File upload error:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to upload photo file.' },
      { status: 500 }
    );
  }
}
