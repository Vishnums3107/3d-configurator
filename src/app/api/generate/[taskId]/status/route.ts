import { NextRequest, NextResponse } from 'next/server';
import axios, { AxiosResponse } from 'axios';

async function fetchWithRetry(url: string, config: object, maxRetries = 3): Promise<AxiosResponse> {
    let lastError;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await axios.get(url, {
                ...config,
                timeout: 30000, // 30 second timeout
            });
        } catch (err) {
            lastError = err;
            console.warn(`Status API attempt ${attempt} failed:`, err instanceof Error ? err.message : err);
            if (attempt < maxRetries) {
                await new Promise(resolve => setTimeout(resolve, 1000 * attempt)); // Exponential backoff
            }
        }
    }
    throw lastError || new Error('Failed after max retries');
}

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ taskId: string }> }
) {
    try {
        const { taskId } = await params;
        const TRIPO_API_KEY = process.env.TRIPO_API_KEY;

        if (!TRIPO_API_KEY) {
            return NextResponse.json(
                { error: 'Tripo3D API key not configured' },
                { status: 500 }
            );
        }

        if (!taskId) {
            return NextResponse.json(
                { error: 'Task ID is required' },
                { status: 400 }
            );
        }

        // Fetch task status from Tripo3D with retry
        const response = await fetchWithRetry(
            `https://api.tripo3d.ai/v2/openapi/task/${taskId}`,
            {
                headers: {
                    'Authorization': `Bearer ${TRIPO_API_KEY}`,
                },
            }
        );

        const data = response.data.data;

        // Map Tripo3D status to our format
        const statusMap: Record<string, string> = {
            queued: 'pending',
            running: 'processing',
            success: 'succeeded',
            failed: 'failed',
        };

        // Get the raw model URL from Tripo3D
        const rawModelUrl = data.output?.model || data.output?.pbr_model || data.output?.base_model || null;

        // Proxy the model URL through our server to bypass CORS
        const modelUrl = rawModelUrl
            ? `/api/model?url=${encodeURIComponent(rawModelUrl)}`
            : null;

        const result = {
            taskId,
            status: statusMap[data.status] || data.status?.toLowerCase() || 'unknown',
            progress: data.progress || 0,
            modelUrl,
            thumbnailUrl: data.output?.rendered_image || null,
            error: data.error || null,
            createdAt: data.created_at,
        };

        return NextResponse.json(result);

    } catch (error) {
        console.error('Status check error:', error);

        if (axios.isAxiosError(error)) {
            const message = error.response?.data?.message || error.response?.data?.error || error.message;
            const status = error.response?.status || 500;
            return NextResponse.json(
                { error: `Tripo3D API error: ${message}` },
                { status }
            );
        }

        return NextResponse.json(
            { error: 'Failed to check task status' },
            { status: 500 }
        );
    }
}
