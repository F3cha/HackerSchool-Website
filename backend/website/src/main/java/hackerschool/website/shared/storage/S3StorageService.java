package hackerschool.website.shared.storage;

import lombok.extern.slf4j.Slf4j;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.util.Optional;
import java.util.UUID;

/**
 * Stores files in a bucket on an S3-compatible server (RustFS in compose.yaml). Every backend instance sees the
 * same files, so the backend can run on more than one server. The bucket stays private: browsers get the files
 * through {@link StoredFileController}, at the same {@code /files/...} URLs as with local storage.
 */
@Slf4j
public class S3StorageService implements StorageService {

	private final S3Client s3;
	private final String bucket;
	private final String publicPath;
	private final ImageProcessor imageProcessor;

	public S3StorageService(S3Client s3, String bucket, String publicPath, ImageProcessor imageProcessor) {
		this.s3 = s3;
		this.bucket = bucket;
		this.publicPath = publicPath;
		this.imageProcessor = imageProcessor;
	}

	/** Creates the bucket on first start, so a fresh server needs no manual setup. */
	public void createBucketIfMissing() {
		try {
			s3.headBucket(b -> b.bucket(bucket));
		} catch (S3Exception e) {
			if (e.statusCode() != 404) {
				throw e;
			}
			s3.createBucket(b -> b.bucket(bucket));
			log.info("Created storage bucket {}", bucket);
		}
	}

	@Override
	public String store(MultipartFile file, String folder) {
		// Never the original bytes: resized, upright and without metadata (see ImageProcessor)
		ImageProcessor.Result image = imageProcessor.prepare(file);

		String key = folder + "/" + UUID.randomUUID() + image.extension();
		try {
			s3.putObject(b -> b.bucket(bucket).key(key).contentType(image.contentType()),
					RequestBody.fromBytes(image.bytes()));
		} catch (SdkException e) {
			throw new StorageException("Could not store file", e);
		}
		return key;
	}

	@Override
	public void delete(String key) {
		if (key == null) {
			return;
		}
		try {
			s3.deleteObject(b -> b.bucket(bucket).key(key));
		} catch (SdkException e) {
			log.warn("Could not delete stored file {}", key, e);
		}
	}

	@Override
	public String urlFor(String key) {
		return key == null ? null : publicPath + "/" + key;
	}

	/** The file's bytes and metadata, or empty if there is no such file. The caller closes the stream. */
	public Optional<ResponseInputStream<GetObjectResponse>> open(String key) {
		try {
			return Optional.of(s3.getObject(b -> b.bucket(bucket).key(key)));
		} catch (S3Exception e) {
			if (e.statusCode() == 404) {
				return Optional.empty();
			}
			throw new StorageException("Could not read stored file", e);
		} catch (SdkException e) {
			throw new StorageException("Could not read stored file", e);
		}
	}
}
