const request = require('supertest');
const express = require('express');

// 1. Module Level Mocks
jest.mock('../queue/jobs', () => ({
    generationQueue: require('./factories').createBullMQMock()
}));

jest.mock('../middleware/auth', () => (req, res, next) => {
    req.user = require('./factories').mockUser; 
    next();
});

const jobsRoute = require('../routes/jobs');
const { generationQueue } = require('../queue/jobs');

// Setup Express App
const app = express();
app.use(express.json());
app.use('/api/jobs', jobsRoute);

describe('GET /api/jobs/:id', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('returns 404 if job does not exist in BullMQ', async () => {
        generationQueue.getJob.mockResolvedValue(null);

        const res = await request(app).get('/api/jobs/missing-123');
        expect(res.statusCode).toBe(404);
        expect(res.body.error).toBe('Job not found');
    });

    test('returns 403 if job belongs to another user or lacks owner metadata', async () => {
        generationQueue.getJob.mockResolvedValue({
            id: 'job-other',
            data: { userId: 'user-9999' },
            getState: jest.fn().mockResolvedValue('completed'),
            progress: 100,
            returnvalue: { content: [{ text: 'secret' }] },
            failedReason: null
        });

        const res = await request(app).get('/api/jobs/job-other');
        expect(res.statusCode).toBe(403);
        expect(res.body.error).toBe('Unauthorized');
        expect(res.body.result).toBeUndefined();

        generationQueue.getJob.mockResolvedValue({
            id: 'job-no-owner',
            data: {},
            getState: jest.fn().mockResolvedValue('completed'),
            progress: 100,
            returnvalue: { content: [{ text: 'secret' }] },
            failedReason: null
        });

        const missingOwnerRes = await request(app).get('/api/jobs/job-no-owner');
        expect(missingOwnerRes.statusCode).toBe(403);
        expect(missingOwnerRes.body.error).toBe('Unauthorized');
    });

    test('returns job progress for active jobs owned by requester', async () => {
        const mockJob = {
            id: 'job-123',
            data: { userId: 'user-1234' },
            getState: jest.fn().mockResolvedValue('active'),
            progress: 50,
            returnvalue: null,
            failedReason: null
        };
        generationQueue.getJob.mockResolvedValue(mockJob);

        const res = await request(app).get('/api/jobs/job-123');
        expect(res.statusCode).toBe(200);
        expect(res.body.state).toBe('active');
        expect(res.body.progress).toBe(50);
        expect(res.body.result).toBe(null);
    });

    test('returns result payload for completed jobs owned by requester', async () => {
        const mockJob = {
            id: 'job-123',
            data: { userId: 'user-1234' },
            getState: jest.fn().mockResolvedValue('completed'),
            progress: 100,
            returnvalue: { content: [{ text: 'done' }] },
            failedReason: null
        };
        generationQueue.getJob.mockResolvedValue(mockJob);

        const res = await request(app).get('/api/jobs/job-123');
        expect(res.statusCode).toBe(200);
        expect(res.body.state).toBe('completed');
        expect(res.body.result.content[0].text).toBe('done');
    });
});
