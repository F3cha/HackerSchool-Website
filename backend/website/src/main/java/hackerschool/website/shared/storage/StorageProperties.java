package hackerschool.website.shared.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param type       {@code local} (a folder on this server) or {@code s3} (an S3-compatible server such as RustFS)
 * @param location   directory where uploaded files are written, when the type is {@code local}
 * @param publicPath URL path prefix the files are served under, whatever the type. Post text links images by it,
 *                   so it must not change once there is content.
 * @param s3         the S3 server, when the type is {@code s3}
 */
@ConfigurationProperties("app.storage")
public record StorageProperties(
		@DefaultValue("local") String type,
		@DefaultValue("uploads") String location,
		@DefaultValue("/files") String publicPath,
		@DefaultValue S3 s3) {

	/**
	 * @param endpoint  where the S3 API listens, e.g. {@code http://localhost:9000}
	 * @param region    required by the S3 protocol; self-hosted servers accept any value
	 * @param bucket    created on startup if it doesn't exist
	 * @param accessKey the server's access key (its user name)
	 * @param secretKey the server's secret key (its password)
	 */
	public record S3(
			String endpoint,
			@DefaultValue("us-east-1") String region,
			@DefaultValue("hackerschool") String bucket,
			String accessKey,
			String secretKey) {
	}
}
