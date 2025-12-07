import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';
import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

export async function GET(request: NextRequest) {
    try {
        // Get the model URL from query params
        const url = request.nextUrl.searchParams.get('url');
        const save = request.nextUrl.searchParams.get('save') === 'true';

        if (!url) {
            return NextResponse.json(
                { error: 'Model URL is required' },
                { status: 400 }
            );
        }

        console.log('Fetching model from:', url);

        // Retry logic for connection resets
        let response;
        let lastError;
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                response = await axios.get(url, {
                    responseType: 'arraybuffer',
                    timeout: 120000, // 120 second timeout
                    headers: {
                        'Accept': '*/*',
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    },
                    maxContentLength: Infinity,
                    maxBodyLength: Infinity,
                });
                break; // Success, exit loop
            } catch (err) {
                lastError = err;
                console.warn(`Attempt ${attempt} failed:`, err instanceof Error ? err.message : err);
                if (attempt < 3) {
                    await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2s before retry
                }
            }
        }

        if (!response) {
            throw lastError || new Error('Failed to fetch model after 3 attempts');
        }

        console.log('Model fetched, size:', response.data.byteLength, 'bytes');

        // If save is requested, save to public folder
        if (save) {
            const modelsDir = path.join(process.cwd(), 'public', 'models', 'generated');
            if (!existsSync(modelsDir)) {
                await mkdir(modelsDir, { recursive: true });
            }

            const filename = `model_${Date.now()}.glb`;
            const filepath = path.join(modelsDir, filename);
            await writeFile(filepath, Buffer.from(response.data));

            console.log('Model saved to:', filepath);

            return NextResponse.json({
                success: true,
                localUrl: `/models/generated/${filename}`,
            });
        }

        // Return the model with appropriate headers
        return new NextResponse(response.data, {
            status: 200,
            headers: {
                'Content-Type': 'model/gltf-binary',
                'Content-Disposition': 'inline',
                'Cache-Control': 'public, max-age=86400',
                'Access-Control-Allow-Origin': '*',
            },
        });

    } catch (error) {
        console.error('Model proxy error:', error);

        if (axios.isAxiosError(error)) {
            const message = error.message;
            const status = error.response?.status || 500;
            console.error('Axios error:', message, 'Status:', status);
            return NextResponse.json(
                { error: `Failed to fetch model: ${message}` },
                { status }
            );
        }

        return NextResponse.json(
            { error: 'Failed to proxy model' },
            { status: 500 }
        );
    }
}
