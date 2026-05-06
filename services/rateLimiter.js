/**
 * Rate Limiter — Token bucket algorithm
 * Enforces Instagram's 200 messages/hour cap and per-user limits
 */
const config = require('../config');
const logger = require('../utils/logger');

class RateLimiter {
  constructor() {
    // Global rate limiter (200/hour)
    this.globalTokens = config.rateLimit.maxPerHour;
    this.globalMax = config.rateLimit.maxPerHour;
    this.globalLastRefill = Date.now();

    // Per-user rate limiters
    this.userBuckets = new Map();
    this.userMax = config.rateLimit.maxPerUserPerHour;

    // Refill interval (tokens per ms)
    this.globalRefillRate = this.globalMax / (60 * 60 * 1000); // tokens per ms

    // Cleanup old user buckets every 10 minutes
    this.cleanupInterval = setInterval(() => this.cleanup(), 10 * 60 * 1000);

    logger.info('Rate limiter initialized', {
      globalMax: this.globalMax,
      perUserMax: this.userMax
    });
  }

  /**
   * Refill global tokens based on elapsed time
   */
  refillGlobal() {
    const now = Date.now();
    const elapsed = now - this.globalLastRefill;
    const tokensToAdd = elapsed * this.globalRefillRate;

    this.globalTokens = Math.min(this.globalMax, this.globalTokens + tokensToAdd);
    this.globalLastRefill = now;
  }

  /**
   * Get or create a per-user bucket
   */
  getUserBucket(userId) {
    if (!this.userBuckets.has(userId)) {
      this.userBuckets.set(userId, {
        tokens: this.userMax,
        lastRefill: Date.now()
      });
    }

    const bucket = this.userBuckets.get(userId);
    const now = Date.now();
    const elapsed = now - bucket.lastRefill;
    const refillRate = this.userMax / (60 * 60 * 1000);
    bucket.tokens = Math.min(this.userMax, bucket.tokens + elapsed * refillRate);
    bucket.lastRefill = now;

    return bucket;
  }

  /**
   * Check if we can send a message to a user
   * @returns {{ allowed: boolean, reason?: string, retryAfterMs?: number }}
   */
  canSend(userId) {
    this.refillGlobal();

    // Check global limit
    if (this.globalTokens < 1) {
      const retryAfterMs = Math.ceil(1 / this.globalRefillRate);
      logger.warn('Global rate limit reached', { tokens: this.globalTokens });
      return {
        allowed: false,
        reason: 'Global rate limit reached (200/hour)',
        retryAfterMs
      };
    }

    // Check per-user limit
    if (userId) {
      const userBucket = this.getUserBucket(userId);
      if (userBucket.tokens < 1) {
        const retryAfterMs = Math.ceil(1 / (this.userMax / (60 * 60 * 1000)));
        logger.warn('Per-user rate limit reached', { userId });
        return {
          allowed: false,
          reason: `Per-user rate limit reached (${this.userMax}/hour)`,
          retryAfterMs
        };
      }
    }

    return { allowed: true };
  }

  /**
   * Record a sent message (consume tokens)
   */
  recordSend(userId) {
    this.refillGlobal();
    this.globalTokens = Math.max(0, this.globalTokens - 1);

    if (userId) {
      const userBucket = this.getUserBucket(userId);
      userBucket.tokens = Math.max(0, userBucket.tokens - 1);
    }

    logger.debug('Rate limiter token consumed', {
      globalRemaining: Math.floor(this.globalTokens),
      userId
    });
  }

  /**
   * Get current rate limiter status (for admin dashboard)
   */
  getStatus() {
    this.refillGlobal();
    return {
      globalTokens: Math.floor(this.globalTokens),
      globalMax: this.globalMax,
      globalUtilization: ((1 - this.globalTokens / this.globalMax) * 100).toFixed(1) + '%',
      activeUsers: this.userBuckets.size,
      perUserMax: this.userMax
    };
  }

  /**
   * Cleanup stale user buckets (older than 2 hours)
   */
  cleanup() {
    const cutoff = Date.now() - (2 * 60 * 60 * 1000);
    let removed = 0;

    for (const [userId, bucket] of this.userBuckets) {
      if (bucket.lastRefill < cutoff) {
        this.userBuckets.delete(userId);
        removed++;
      }
    }

    if (removed > 0) {
      logger.debug('Rate limiter cleanup', { removed, remaining: this.userBuckets.size });
    }
  }

  /**
   * Shutdown cleanup
   */
  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }
}

// Singleton
const rateLimiter = new RateLimiter();

module.exports = rateLimiter;
