import fs from "fs";
import path from "path";
import { Readable } from "stream";

// Mock definitions matching GCS interface used in the app
export class MockFile {
    name: string;
    storagePath: string;

    constructor(name: string, storageBasePath: string) {
        this.name = name;
        this.storagePath = path.join(storageBasePath, name);
    }

    async exists(): Promise<[boolean]> {
        return [fs.existsSync(this.storagePath)];
    }

    async download(options: { destination: string }): Promise<void> {
        if (!fs.existsSync(this.storagePath)) {
            throw new Error(`File not found: ${this.storagePath}`);
        }
        fs.copyFileSync(this.storagePath, options.destination);
    }

    async getMetadata(): Promise<[any]> {
        if (!fs.existsSync(this.storagePath)) {
            throw new Error("File not found");
        }
        const stats = fs.statSync(this.storagePath);
        return [{
            contentType: "application/octet-stream", // Simplified
            size: stats.size
        }];
    }

    createReadStream(): Readable {
        return fs.createReadStream(this.storagePath);
    }
}

export class MockBucket {
    name: string;
    basePath: string;

    constructor(name: string) {
        this.name = name;
        this.basePath = path.join(process.cwd(), "uploads", name);
        if (!fs.existsSync(this.basePath)) {
            fs.mkdirSync(this.basePath, { recursive: true });
        }
    }

    file(name: string): MockFile {
        return new MockFile(name, this.basePath);
    }

    async upload(localPath: string, options: { destination: string }): Promise<void> {
        const destPath = path.join(this.basePath, options.destination);
        const destDir = path.dirname(destPath);
        if (!fs.existsSync(destDir)) {
            fs.mkdirSync(destDir, { recursive: true });
        }
        fs.copyFileSync(localPath, destPath);
    }
}

export class MockStorage {
    projectId: string;

    constructor(options: any) {
        this.projectId = options.projectId || "local-project";
    }

    bucket(name: string): MockBucket {
        return new MockBucket(name);
    }
}
