package hackerschool.website.shared.storage;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;

import java.net.URI;

/** Active when {@code app.storage.type=s3}. */
@Configuration
@ConditionalOnProperty(name = "app.storage.type", havingValue = "s3")
public class S3StorageConfig {

	@Bean
	S3Client s3Client(StorageProperties properties) {
		StorageProperties.S3 s3 = properties.s3();
		if (!StringUtils.hasText(s3.endpoint()) || !StringUtils.hasText(s3.accessKey()) || !StringUtils.hasText(s3.secretKey())) {
			throw new IllegalStateException("app.storage.type=s3 needs S3_ENDPOINT, S3_ACCESS_KEY and S3_SECRET_KEY");
		}
		return S3Client.builder()
				.endpointOverride(URI.create(s3.endpoint()))
				.region(Region.of(s3.region()))
				.credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(s3.accessKey(), s3.secretKey())))
				// http://server:9000/bucket/key instead of http://bucket.server:9000/key, which needs DNS per bucket
				.forcePathStyle(true)
				// The SDK's default checksums are an AWS extension; only send them where S3 requires them,
				// so any S3-compatible server works
				.requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
				.responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
				.build();
	}

	@Bean
	S3StorageService s3StorageService(S3Client s3Client, StorageProperties properties, ImageProcessor imageProcessor) {
		S3StorageService service = new S3StorageService(s3Client, properties.s3().bucket(), properties.publicPath(), imageProcessor);
		service.createBucketIfMissing();
		return service;
	}
}
