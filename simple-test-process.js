#!/usr/bin/env node

// Simple Datadog APM integration (automatically monitors CPU/memory)
const tracer = require('dd-trace').init({
    service: 'simple-batch-processor',
    runtimeMetrics: true,
    profiling: true,
    logInjection: true
});

const pidusage = require('pidusage');

// Simple configuration
const batchSize = parseInt(process.argv[2]) || 1000;
const keepAlive = process.argv.includes('--keep-alive');
const holdResources = process.argv.includes('--hold-resources');

console.log(`🚀 Starting simple batch processor (size: ${batchSize})`);
console.log(`🔒 Keep alive: ${keepAlive}, Hold resources: ${holdResources}`);

class SimpleProcessor {
    constructor() {
        this.resourceStore = [];
        this.isRunning = false;
        this.startTime = Date.now();
    }

    // CPU intensive work
    async cpuWork(iterations) {
        console.log(`🧮 CPU work: ${iterations} iterations`);
        const span = tracer.startSpan('cpu_work');

        let result = 0;
        for (let i = 0; i < iterations; i++) {
            result += Math.sin(i) * Math.cos(i) * Math.sqrt(i);
        }

        span.finish();
        console.log(`✅ CPU work completed`);
        return result;
    }

    // Memory intensive work
    async memoryWork(dataSize) {
        console.log(`💾 Memory work: ${dataSize} data points`);
        const span = tracer.startSpan('memory_work');

        // Create large data structure
        const data = Array(dataSize).fill().map((_, i) => ({
            id: i,
            data: Array(100).fill(Math.random()),
            buffer: Buffer.alloc(1024, i % 256)
        }));

        // Hold resources if requested
        if (holdResources) {
            this.resourceStore.push(data);
            console.log(`🔒 Holding data in memory (${this.resourceStore.length} datasets)`);
        }

        const memUsage = process.memoryUsage();

        span.finish();
        console.log(`✅ Memory work completed (${Math.round(memUsage.heapUsed / 1024 / 1024)}MB heap)`);
        return data.length;
    }

    // Monitor resources
    async monitor() {
        try {
            const stats = await pidusage(process.pid);
            console.log(`📈 CPU: ${stats.cpu.toFixed(1)}%, Memory: ${Math.round(stats.memory / 1024 / 1024)}MB, Datasets: ${this.resourceStore.length}`);
        } catch (error) {
            console.error('Monitor error:', error.message);
        }
    }

    // Continuous work (for keep-alive mode)
    async continuousWork() {
        if (!this.isRunning) return;

        // Light background work
        let result = 0;
        for (let i = 0; i < 5000; i++) {
            result += Math.random() * Math.PI;
        }

        console.log(`🔄 Background work cycle completed (uptime: ${Math.round((Date.now() - this.startTime) / 1000)}s)`);

        // Schedule next cycle
        setTimeout(() => this.continuousWork(), 10000);
    }

    // Main execution
    async run() {
        const span = tracer.startSpan('batch_execution');
        span.setTag('batch_size', batchSize);
        span.finish();

        try {
            // Start monitoring
            const monitorInterval = setInterval(() => this.monitor(), 2000);

            // Phase 1: CPU work
            await this.cpuWork(batchSize * 5);

            // Phase 2: Memory work
            await this.memoryWork(batchSize);

            console.log(`✅ Batch processing completed in ${Date.now() - this.startTime}ms`);

            // Keep alive mode
            if (keepAlive) {
                console.log('\n🔒 Entering keep-alive mode...');
                console.log('📊 Process will continue running and monitoring');
                console.log('🛑 Press Ctrl+C to stop\n');

                this.isRunning = true;
                this.continuousWork();

                // Keep process alive
                await new Promise((resolve) => {
                    process.on('SIGINT', () => {
                        console.log('\n🛑 Shutting down...');
                        clearInterval(monitorInterval);
                        this.isRunning = false;
                        console.log(`🧹 Released ${this.resourceStore.length} datasets`);
                        resolve();
                    });
                });
            } else {
                clearInterval(monitorInterval);
            }

        } catch (error) {
            console.error('❌ Error:', error.message);
        }
    }
}

// Show help
if (process.argv.includes('--help')) {
    console.log(`
Usage: node simple-test-process.js [batch-size] [options]

Arguments:
  batch-size                   Number for batch size (default: 1000)

Options:
  --keep-alive                 Keep process running indefinitely
  --hold-resources            Hold allocated memory
  --help                      Show this help

Examples:
  node simple-test-process.js 2000
  node simple-test-process.js 1500 --keep-alive
  node simple-test-process.js 1000 --keep-alive --hold-resources
`);
    process.exit(0);
}

// Run the processor
const processor = new SimpleProcessor();
processor.run().catch(console.error);
