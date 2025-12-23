# kap-b2

> [Kap](https://github.com/wulkano/kap) plugin - Share on [Backblaze B2](https://www.backblaze.com/cloud-storage)

## Install

In the `Kap` menu, go to `Preferences…`, select the `Plugins` pane, find this plugin, and click `Install`.

## Usage

1. Configure your B2 credentials by clicking the gear icon next to the plugin
2. After recording, select an export format and click `Share to Backblaze B2`
3. The public URL is copied to your clipboard

## Configuration

| Setting | Description |
|---------|-------------|
| Application Key ID | Your B2 application key ID |
| Application Key | Your B2 application key secret |
| Region | Your bucket's region (e.g., `us-west-004`, `eu-central-003`) |
| Bucket Name | Your B2 bucket name |
| Directory | Optional subfolder path |
| Custom Public URL | Optional custom domain (leave empty for native B2 URL) |
| Add Timestamp to Filename | Prefix filenames with timestamp to avoid overwrites |

Get your API credentials from the [Backblaze Application Keys page](https://secure.backblaze.com/app_keys.htm).

## Native B2 URLs

If you don't set a custom public URL, files are accessible via B2's native friendly URL format:
```
https://f004.backblazeb2.com/file/{bucket-name}/{filename}
```

## License

MIT © [Tristan Remy](https://github.com/tristanremy)
