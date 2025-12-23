import { readFile } from "fs/promises";
import path from "path";
import aws4 from "aws4";

const contentTypes = new Map([
  [".gif", "image/gif"],
  [".mp4", "video/mp4"],
  [".webm", "video/webm"],
  [".apng", "image/apng"],
]);

interface KapConfig {
  get(key: string): string;
}

interface RequestOptions {
  method?: string;
  headers?: Record<string, string | number | undefined>;
  body?: Buffer;
}

interface KapContext {
  filePath(): Promise<string>;
  config: KapConfig;
  request(url: string, options?: RequestOptions): Promise<{ body: string }>;
  setProgress(text: string, percentage?: number): void;
  copyToClipboard(text: string): void;
  notify(text: string, action?: () => void): void;
  cancel(): void;
}

const isValidRegion = (region: string): boolean => {
  // B2 regions: us-west-000 through 004, eu-central-003, etc.
  return /^[a-z]{2}-[a-z]+-\d{3}$/.test(region);
};

const isValidBucketName = (name: string): boolean => {
  // B2 bucket names: 6-63 chars, alphanumeric and hyphens
  return /^[a-z0-9][a-z0-9-]{4,61}[a-z0-9]$/.test(name);
};

const action = async (context: KapContext) => {
  const keyId = context.config.get("keyId");
  const applicationKey = context.config.get("applicationKey");
  const region = context.config.get("region");
  const bucket = context.config.get("bucket");
  const directory = context.config.get("directory") || "";
  const publicUrl = context.config.get("publicUrl");

  if (!keyId || keyId.length < 10) {
    context.notify("Invalid Key ID. Check your Backblaze application key.");
    context.cancel();
    return;
  }

  if (!isValidRegion(region)) {
    context.notify("Invalid region. Format: us-west-004, eu-central-003, etc.");
    context.cancel();
    return;
  }

  if (!isValidBucketName(bucket)) {
    context.notify("Invalid Bucket Name. Use 6-63 lowercase letters, numbers, and hyphens.");
    context.cancel();
    return;
  }

  if (publicUrl && !publicUrl.startsWith("https://")) {
    context.notify("Public URL must start with https://");
    context.cancel();
    return;
  }

  const filePath = await context.filePath();
  const fileBuffer = await readFile(filePath);

  context.setProgress("Uploading to B2…", 0);

  const addTimestamp = context.config.get("addTimestamp") === "true";
  const originalFilename = path.basename(filePath);
  const filename = addTimestamp ? `${Date.now()}-${originalFilename}` : originalFilename;
  const key = directory ? path.posix.join(directory, filename) : filename;
  const extension = path.extname(filename);
  const contentType = contentTypes.get(extension) || "application/octet-stream";

  const host = `s3.${region}.backblazeb2.com`;
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  const fullPath = `/${bucket}/${encodedKey}`;
  const url = `https://${host}${fullPath}`;

  const signed = aws4.sign(
    {
      host,
      path: fullPath,
      method: "PUT",
      headers: {
        "Content-Type": contentType,
        "Content-Length": fileBuffer.length,
      },
      body: fileBuffer,
      service: "s3",
      region,
    },
    {
      accessKeyId: keyId,
      secretAccessKey: applicationKey,
    }
  );

  try {
    context.setProgress("Uploading to B2…", 0.5);

    await context.request(url, {
      method: "PUT",
      headers: signed.headers as Record<string, string | number | undefined>,
      body: fileBuffer,
    });

    let uploadUrl: string;
    if (publicUrl) {
      const baseUrl = publicUrl.replace(/\/$/, "");
      uploadUrl = `${baseUrl}/${encodedKey}`;
    } else {
      uploadUrl = `https://f${region.split("-")[2]}.backblazeb2.com/file/${bucket}/${encodedKey}`;
    }

    context.copyToClipboard(uploadUrl);
    context.notify("B2 URL copied to the clipboard");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    if (message.includes("Unauthorized") || message.includes("401")) {
      context.notify("Authentication failed. Check your Key ID and Application Key.");
    } else if (message.includes("NoSuchBucket") || message.includes("404")) {
      context.notify("Bucket not found. Check your bucket name and region.");
    } else if (message.includes("AccessDenied") || message.includes("403")) {
      context.notify("Access denied. Check your application key permissions.");
    } else {
      context.notify(`Upload failed: ${message}`);
    }

    context.cancel();
  }
};

const b2 = {
  title: "Share to Backblaze B2",
  formats: ["gif", "mp4", "webm", "apng"],
  action,
  configDescription:
    "Get your Application Key from https://secure.backblaze.com/app_keys.htm — create a key with read/write access to your bucket.",
  config: {
    keyId: {
      title: "Application Key ID",
      type: "string",
      default: "",
      required: true,
    },
    applicationKey: {
      title: "Application Key",
      type: "string",
      default: "",
      required: true,
    },
    region: {
      title: "Region",
      description: "e.g., us-west-004, eu-central-003",
      type: "string",
      default: "us-west-004",
      required: true,
    },
    bucket: {
      title: "Bucket Name",
      type: "string",
      default: "",
      required: true,
    },
    directory: {
      title: "Directory",
      type: "string",
      default: "",
      required: false,
    },
    publicUrl: {
      title: "Custom Public URL (optional)",
      description: "Leave empty to use native B2 URL",
      type: "string",
      default: "",
      required: false,
    },
    addTimestamp: {
      title: "Add Timestamp to Filename",
      description: "Prefix filenames with timestamp to avoid overwrites",
      type: "boolean",
      default: false,
      required: false,
    },
  },
};

export const shareServices = [b2];
