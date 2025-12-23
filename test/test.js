import test from "ava";
import kapPluginTest from "kap-plugin-test";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixtures = (name) => join(__dirname, "fixtures", name);

test("uploads file and copies URL to clipboard (custom URL)", async (t) => {
  const plugin = kapPluginTest(fixtures("recording.gif"), {
    config: {
      keyId: "0012345678901234567890123",
      applicationKey: "K001abcdefghijklmnopqrstuvwxyz123",
      region: "us-west-004",
      bucket: "my-bucket",
      directory: "",
      publicUrl: "https://cdn.example.com",
    },
  });

  plugin.context.request.resolves({ body: "" });

  await plugin.run();

  t.true(plugin.context.request.called);

  const requestCall = plugin.context.request.lastCall;
  t.regex(requestCall.args[0], /s3\.us-west-004\.backblazeb2\.com/);
  t.is(requestCall.args[1].method, "PUT");

  t.true(
    plugin.context.copyToClipboard.calledWith(
      "https://cdn.example.com/recording.gif"
    )
  );
});

test("uploads file with native B2 URL when no custom URL provided", async (t) => {
  const plugin = kapPluginTest(fixtures("recording.gif"), {
    config: {
      keyId: "0012345678901234567890123",
      applicationKey: "K001abcdefghijklmnopqrstuvwxyz123",
      region: "us-west-004",
      bucket: "my-bucket",
      directory: "",
      publicUrl: "",
    },
  });

  plugin.context.request.resolves({ body: "" });

  await plugin.run();

  t.true(
    plugin.context.copyToClipboard.calledWith(
      "https://f004.backblazeb2.com/file/my-bucket/recording.gif"
    )
  );
});

test("uploads file with directory prefix", async (t) => {
  const plugin = kapPluginTest(fixtures("recording.mp4"), {
    config: {
      keyId: "0012345678901234567890123",
      applicationKey: "K001abcdefghijklmnopqrstuvwxyz123",
      region: "eu-central-003",
      bucket: "my-bucket",
      directory: "uploads/videos",
      publicUrl: "https://cdn.example.com",
    },
  });

  plugin.context.request.resolves({ body: "" });

  await plugin.run();

  t.true(
    plugin.context.copyToClipboard.calledWith(
      "https://cdn.example.com/uploads/videos/recording.mp4"
    )
  );
});

test("cancels on invalid key ID", async (t) => {
  const plugin = kapPluginTest(fixtures("recording.gif"), {
    config: {
      keyId: "short",
      applicationKey: "K001abcdefghijklmnopqrstuvwxyz123",
      region: "us-west-004",
      bucket: "my-bucket",
      directory: "",
      publicUrl: "",
    },
  });

  await plugin.run();

  t.true(plugin.context.cancel.called);
  t.true(plugin.context.notify.called);
  t.regex(plugin.context.notify.lastCall.args[0], /Key ID/);
});

test("cancels on invalid region", async (t) => {
  const plugin = kapPluginTest(fixtures("recording.gif"), {
    config: {
      keyId: "0012345678901234567890123",
      applicationKey: "K001abcdefghijklmnopqrstuvwxyz123",
      region: "invalid-region",
      bucket: "my-bucket",
      directory: "",
      publicUrl: "",
    },
  });

  await plugin.run();

  t.true(plugin.context.cancel.called);
  t.true(plugin.context.notify.called);
  t.regex(plugin.context.notify.lastCall.args[0], /region/i);
});

test("cancels on invalid bucket name", async (t) => {
  const plugin = kapPluginTest(fixtures("recording.gif"), {
    config: {
      keyId: "0012345678901234567890123",
      applicationKey: "K001abcdefghijklmnopqrstuvwxyz123",
      region: "us-west-004",
      bucket: "INVALID_BUCKET",
      directory: "",
      publicUrl: "",
    },
  });

  await plugin.run();

  t.true(plugin.context.cancel.called);
  t.true(plugin.context.notify.called);
  t.regex(plugin.context.notify.lastCall.args[0], /Bucket Name/);
});

test("cancels on invalid public URL (http instead of https)", async (t) => {
  const plugin = kapPluginTest(fixtures("recording.gif"), {
    config: {
      keyId: "0012345678901234567890123",
      applicationKey: "K001abcdefghijklmnopqrstuvwxyz123",
      region: "us-west-004",
      bucket: "my-bucket",
      directory: "",
      publicUrl: "http://not-https.com",
    },
  });

  await plugin.run();

  t.true(plugin.context.cancel.called);
  t.true(plugin.context.notify.called);
  t.regex(plugin.context.notify.lastCall.args[0], /https/);
});

test("handles upload errors gracefully", async (t) => {
  const plugin = kapPluginTest(fixtures("recording.gif"), {
    config: {
      keyId: "0012345678901234567890123",
      applicationKey: "K001abcdefghijklmnopqrstuvwxyz123",
      region: "us-west-004",
      bucket: "my-bucket",
      directory: "",
      publicUrl: "",
    },
  });

  plugin.context.request.rejects(new Error("Network error"));

  await plugin.run();

  t.true(plugin.context.cancel.called);
  t.true(plugin.context.notify.called);
});

test("adds timestamp to filename when addTimestamp is true", async (t) => {
  const plugin = kapPluginTest(fixtures("recording.gif"), {
    config: {
      keyId: "0012345678901234567890123",
      applicationKey: "K001abcdefghijklmnopqrstuvwxyz123",
      region: "us-west-004",
      bucket: "my-bucket",
      directory: "",
      publicUrl: "https://example.com",
      addTimestamp: "true",
    },
  });

  plugin.context.request.resolves({ body: "" });

  await plugin.run();

  const clipboardArg = plugin.context.copyToClipboard.lastCall.args[0];
  t.regex(clipboardArg, /https:\/\/example\.com\/\d+-recording\.gif/);
});

test("uses correct region in native B2 URL", async (t) => {
  const plugin = kapPluginTest(fixtures("recording.gif"), {
    config: {
      keyId: "0012345678901234567890123",
      applicationKey: "K001abcdefghijklmnopqrstuvwxyz123",
      region: "eu-central-003",
      bucket: "my-bucket",
      directory: "",
      publicUrl: "",
    },
  });

  plugin.context.request.resolves({ body: "" });

  await plugin.run();

  t.true(
    plugin.context.copyToClipboard.calledWith(
      "https://f003.backblazeb2.com/file/my-bucket/recording.gif"
    )
  );
});
