import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  private readonly startTime: Date = new Date();

  /**
   * Health check endpoint providing API status and basic information
   * @returns Object with health check information
   */
  getHealthCheck(): object {
    return {
      message: 'Medical Care API is running successfully',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      uptime: this.getUptime(),
      environment: process.env.NODE_ENV || 'development',
    };
  }

  /**
   * Calculate API uptime since startup
   * @private
   * @returns Formatted uptime string
   */
  private getUptime(): string {
    const uptimeMs = Date.now() - this.startTime.getTime();
    const seconds = Math.floor(uptimeMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }
}
