import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';
import FormData from 'form-data';

const TRIPO_API_BASE = 'https://api.tripo3d.ai/v2/openapi';

export async function POST(request: NextRequest) {
    try {
        const TRIPO_API_KEY = process.env.TRIPO_API_KEY;

        if (!TRIPO_API_KEY) {
            console.error('TRIPO_API_KEY is undefined');
            return NextResponse.json(
                { error: 'Tripo3D API key not configured. Add TRIPO_API_KEY to .env.local' },
                { status: 500 }
            );
        }

        const formData = await request.formData();
        const imageFile = formData.get('image') as File | null;
        const imageUrl = formData.get('imageUrl') as string | null;

        if (!imageFile && !imageUrl) {
            return NextResponse.json(
                { error: 'Please provide an image file or image URL' },
                { status: 400 }
            );
        }

        let imageToken: string | undefined;

        if (imageFile) {
            // Step 1: Upload image to get image_token
            const uploadFormData = new FormData();
            const bytes = await imageFile.arrayBuffer();
            const buffer = Buffer.from(bytes);
            uploadFormData.append('file', buffer, {
                filename: imageFile.name || 'image.png',
                contentType: imageFile.type || 'image/png',
            });

            try {
                const uploadResponse = await axios.post(
                    `${TRIPO_API_BASE}/upload`,
                    uploadFormData,
                    {
                        headers: {
                            'Authorization': `Bearer ${TRIPO_API_KEY}`,
                            ...uploadFormData.getHeaders(),
                        },
                    }
                );

                imageToken = uploadResponse.data.data?.image_token;

                if (!imageToken) {
                    console.error('Upload response:', uploadResponse.data);
                    return NextResponse.json(
                        { error: 'Failed to get image token from upload' },
                        { status: 500 }
                    );
                }
            } catch (uploadError) {
                console.error('Upload error:', uploadError);
                if (axios.isAxiosError(uploadError)) {
                    const message = uploadError.response?.data?.message || uploadError.message;
                    return NextResponse.json(
                        { error: `Image upload failed: ${message}` },
                        { status: uploadError.response?.status || 500 }
                    );
                }
                throw uploadError;
            }
        }

        // Step 2: Create the image-to-model task
        const taskBody: Record<string, unknown> = {
            type: 'image_to_model',
        };

        if (imageToken) {
            taskBody.file = { type: 'image_token', file_token: imageToken };
        } else if (imageUrl) {
            taskBody.file = { type: 'url', url: imageUrl };
        }

        const response = await axios.post(
            `${TRIPO_API_BASE}/task`,
            taskBody,
            {
                headers: {
                    'Authorization': `Bearer ${TRIPO_API_KEY}`,
                    'Content-Type': 'application/json',
                },
            }
        );

        const taskId = response.data.data?.task_id;

        if (!taskId) {
            console.error('No task_id in response:', response.data);
            return NextResponse.json(
                { error: 'Failed to get task ID from Tripo3D' },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            taskId: taskId,
            message: 'Generation task created successfully',
        });

    } catch (error) {
        console.error('Generation error:', error);

        if (axios.isAxiosError(error)) {
            const message = error.response?.data?.message || error.response?.data?.error || error.message;
            const status = error.response?.status || 500;
            console.error('Axios error details:', error.response?.data);
            return NextResponse.json(
                { error: `Tripo3D API error: ${message}` },
                { status }
            );
        }

        return NextResponse.json(
            { error: 'Failed to create generation task' },
            { status: 500 }
        );
    }
}
