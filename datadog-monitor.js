const StatsD = require('hot-shots');
const pidusage = require('pidusage');
require('dotenv').config();

class DatadogMonitor {
    constructor() {
        this.client = new StatsD({
            host: process.env.DD_AGENT_HOST || 'localhost',
            port: process.env.DD_DOGSTATSD_PORT || 8125,
            prefix: 'nodeapp.',
            globalTags: {
                env: process.env.NODE_ENV || 'development',
                service: 'resource-test'
            }
        });
    }

    // Send custom metrics to Datadog
    sendMetric(name, value, tags = {}) {
        this.client.gauge(name, value, tags);
    }

    // Send increment counter
    increment(name, tags = {}) {
        this.client.increment(name, tags);
    }

    // Send timing metric
    timing(name, value, tags = {}) {
        this.client.timing(name, value, tags);
    }

    // Monitor process resources
    async monitorProcess(pid = process.pid, tags = {}) {
        try {
            const stats = await pidusage(pid);
            
            // Send CPU usage
            this.sendMetric('cpu.usage', stats.cpu, tags);
            
            // Send memory usage (in MB)
            this.sendMetric('memory.usage', stats.memory / 1024 / 1024, tags);
            
            // Send elapsed time
            this.sendMetric('process.elapsed', stats.elapsed, tags);
            
            return stats;
        } catch (error) {
            console.error('Error monitoring process:', error);
            return null;
        }
    }

    // Close the connection
    close() {
        this.client.close();
    }
}

module.exports = DatadogMonitor;
