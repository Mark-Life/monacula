// Records each frame: when its drawable was asked for, what it shows, and when it reached the screen.
#include "probe.h"
#import <objc/runtime.h>
#include <pthread.h>
#include <time.h>

Frame frames[MAX_FRAMES];
_Atomic int frame_count;
Places places;
Seen seen;
double busy_cpu, busy_gpu;
static IMP next_drawable;
static double cpu_before, heard, drawn;

static double thread_cpu(void) { return (double)clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID) / 1e9; }

uint64_t probe_place(uint64_t cell, uint64_t row, uint64_t editor, uint64_t file, uint64_t lines) {
    places = (Places){ (double)cell / 1e3, (double)row / 1e3, (double)editor / 1e3, (double)file / 1e3, lines };
    return 0;
}

uint64_t probe_drawn(uint64_t top, uint64_t left, uint64_t len, uint64_t caret, uint64_t anchor) {
    seen = (Seen){ (double)top / 1e3, (double)left / 1e3, len, caret, anchor };
    drawn = CACurrentMediaTime();
    return 0;
}

uint64_t probe_heard(void) { if (!heard) heard = CACurrentMediaTime(); return 0; }

// Extra work on the same graphics device, placed before the frame: the frame then waits for it.
static void load_gpu(id<MTLDevice> device) {
    static id<MTLCommandQueue> queue; static id<MTLComputePipelineState> pipe; static uint32_t rounds = 200;
    if (!queue) {
        NSString *src = @"kernel void burn(device float *o [[buffer(0)]], constant uint &n [[buffer(1)]], uint i [[thread_position_in_grid]]) { float x = i; for (uint k = 0; k < n; k++) x = fract(sin(x) * 43758.5f); o[i % 1024] = x; }";
        id<MTLLibrary> lib = [device newLibraryWithSource:[@"#include <metal_stdlib>\nusing namespace metal;\n" stringByAppendingString:src] options:nil error:nil];
        pipe = [device newComputePipelineStateWithFunction:[lib newFunctionWithName:@"burn"] error:nil];
        queue = [device newCommandQueue];
    }
    id<MTLCommandBuffer> cb = [queue commandBuffer];
    id<MTLComputeCommandEncoder> e = [cb computeCommandEncoder];
    [e setComputePipelineState:pipe];
    [e setBuffer:[device newBufferWithLength:4096 options:MTLResourceStorageModePrivate] offset:0 atIndex:0];
    [e setBytes:&rounds length:4 atIndex:1];
    [e dispatchThreads:MTLSizeMake(65536, 1, 1) threadsPerThreadgroup:MTLSizeMake(64, 1, 1)];
    [e endEncoding];
    [cb addCompletedHandler:^(id<MTLCommandBuffer> done) {
        double took = done.GPUEndTime - done.GPUStartTime;
        if (took > 0) rounds = (uint32_t)MIN(MAX(rounds * MIN(MAX(busy_gpu / took, 0.5), 2.0), 10.0), 200000.0);
    }];
    [cb commit];
}

// `ui` asks for its command buffer right after the picture to draw into, on the main thread.
static IMP next_commands;
static Frame *open_frame;
static id commands(id queue, SEL sel) {
    id<MTLCommandBuffer> cb = ((id (*)(id, SEL))next_commands)(queue, sel);
    Frame *f = NSThread.isMainThread ? open_frame : NULL;
    if (!f) return cb;
    open_frame = NULL;
    [cb addScheduledHandler:^(id<MTLCommandBuffer> b) { (void)b; f->sent = CACurrentMediaTime(); }];
    [cb addCompletedHandler:^(id<MTLCommandBuffer> b) { f->gpu_from = b.GPUStartTime; f->gpu_to = b.GPUEndTime; }];
    return cb;
}
static void watch_commands(id<MTLDevice> device) {
    if (next_commands) return;
    Method m = class_getInstanceMethod(object_getClass([device newCommandQueue]), @selector(commandBuffer));
    next_commands = method_setImplementation(m, (IMP)commands);
}

static id hooked(id layer, SEL sel) {
    watch_commands(((CAMetalLayer *)layer).device);
    double at = CACurrentMediaTime(), cpu = thread_cpu();
    for (double end = CACurrentMediaTime() + busy_cpu; CACurrentMediaTime() < end;) {}
    if (busy_gpu > 0) load_gpu(((CAMetalLayer *)layer).device);
    double asked = CACurrentMediaTime();
    id<CAMetalDrawable> d = ((id (*)(id, SEL))next_drawable)(layer, sel);
    int i = frame_count;
    if (!d || i >= MAX_FRAMES) return d;
    frames[i] = (Frame){ at, cpu - cpu_before, CACurrentMediaTime() - asked, -1, seen, heard, drawn, 0, 0, 0 };
    open_frame = &frames[i];
    heard = 0;
    cpu_before = cpu;
    frame_count = i + 1;
    [d addPresentedHandler:^(id<MTLDrawable> done) { frames[i].shown = done.presentedTime; }];
    return d;
}

uint64_t probe_start(void) {
    Method m = class_getInstanceMethod(CAMetalLayer.class, @selector(nextDrawable));
    next_drawable = method_setImplementation(m, (IMP)hooked);
    pthread_t t;
    return (uint64_t)pthread_create(&t, NULL, drive, NULL);
}
