package hackerschool.website.shared.storage;

import hackerschool.website.shared.exception.BadRequestException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import java.util.UUID;

/**
 * Stores files on the local filesystem under {@code app.storage.location}.
 */
@Slf4j
@Service
public class LocalStorageService implements StorageService {

	// No GIFs: still images only
	private static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

	private final Path root;
	private final String publicPath;
	private final ImageProcessor imageProcessor;

	public LocalStorageService(StorageProperties properties, ImageProcessor imageProcessor) {
		this.root = Path.of(properties.location()).toAbsolutePath().normalize();
		this.publicPath = properties.publicPath();
		this.imageProcessor = imageProcessor;
	}

	@Override
	public String store(MultipartFile file, String folder) {
		if (file == null || file.isEmpty()) {
			throw new BadRequestException("File is empty");
		}
		String contentType = file.getContentType();
		if (contentType == null || !IMAGE_TYPES.contains(contentType)) {
			throw new BadRequestException("Unsupported file type: " + contentType);
		}

		// Never the original bytes: resized, upright and without metadata (see ImageProcessor)
		ImageProcessor.Result image;
		try {
			image = imageProcessor.process(file.getBytes(), contentType);
		} catch (IOException e) {
			throw new StorageException("Could not read upload", e);
		}

		String key = folder + "/" + UUID.randomUUID() + image.extension();
		Path target = resolve(key);
		try {
			Files.createDirectories(target.getParent());
			Files.write(target, image.bytes());
		} catch (IOException e) {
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
			Files.deleteIfExists(resolve(key));
		} catch (IOException e) {
			log.warn("Could not delete stored file {}", key, e);
		}
	}

	@Override
	public String urlFor(String key) {
		return key == null ? null : publicPath + "/" + key;
	}

	private Path resolve(String key) {
		Path path = root.resolve(key).normalize();
		if (!path.startsWith(root)) {
			throw new BadRequestException("Invalid storage key");
		}
		return path;
	}

}
