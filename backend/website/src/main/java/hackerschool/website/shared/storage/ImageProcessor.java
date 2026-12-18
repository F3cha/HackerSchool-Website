package hackerschool.website.shared.storage;

import hackerschool.website.shared.exception.BadRequestException;
import net.coobird.thumbnailator.Thumbnails;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.Set;

/**
 * Makes an uploaded image fit for the site: at most {@value #MAX_SIDE} px on its longest side, turned upright
 * by its EXIF orientation, and re-encoded. Re-encoding writes only the pixels, so metadata such as the GPS
 * location a phone stores in a photo is never published.
 * <p>
 * Photos become JPEG. PNGs stay PNG (logos and screenshots would blur as JPEG), and so does anything with
 * transparency, which JPEG can't keep.
 */
@Component
public class ImageProcessor {

	static final int MAX_SIDE = 1920;
	// Checked from the header before decoding, so a small file claiming huge dimensions can't exhaust memory
	static final long MAX_PIXELS = 40_000_000L;
	private static final float JPEG_QUALITY = 0.82f;
	// No GIFs: still images only
	private static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

	public record Result(byte[] bytes, String extension) {

		public String contentType() {
			return ".png".equals(extension) ? "image/png" : "image/jpeg";
		}
	}

	/** Checks that the upload is a supported image and processes it. Used by every {@link StorageService}. */
	public Result prepare(MultipartFile file) {
		if (file == null || file.isEmpty()) {
			throw new BadRequestException("File is empty");
		}
		String contentType = file.getContentType();
		if (contentType == null || !IMAGE_TYPES.contains(contentType)) {
			throw new BadRequestException("Unsupported file type: " + contentType);
		}
		try {
			return process(file.getBytes(), contentType);
		} catch (IOException e) {
			throw new StorageException("Could not read upload", e);
		}
	}

	/** @param contentType the upload's type, already checked to be JPEG, PNG or WebP */
	public Result process(byte[] input, String contentType) {
		long[] size = readSize(input);
		long longest = Math.max(size[0], size[1]);
		double scale = Math.min(1.0, (double) MAX_SIDE / longest);

		BufferedImage image;
		try {
			// Thumbnailator applies the EXIF orientation, so phone photos aren't saved sideways
			image = Thumbnails.of(new ByteArrayInputStream(input)).scale(scale).asBufferedImage();
		} catch (IOException | RuntimeException e) {
			throw new BadRequestException("The image could not be read");
		}

		boolean png = "image/png".equals(contentType) || image.getColorModel().hasAlpha();
		try {
			return png ? new Result(writePng(image), ".png") : new Result(writeJpeg(image), ".jpg");
		} catch (IOException e) {
			throw new StorageException("Could not encode image", e);
		}
	}

	private static long[] readSize(byte[] input) {
		try (ImageInputStream stream = ImageIO.createImageInputStream(new ByteArrayInputStream(input))) {
			Iterator<ImageReader> readers = stream == null ? null : ImageIO.getImageReaders(stream);
			if (readers == null || !readers.hasNext()) {
				throw new BadRequestException("The file is not a valid image");
			}
			ImageReader reader = readers.next();
			try {
				reader.setInput(stream, true, true);
				long width = reader.getWidth(0);
				long height = reader.getHeight(0);
				if (width <= 0 || height <= 0) {
					throw new BadRequestException("The file is not a valid image");
				}
				if (width * height > MAX_PIXELS) {
					throw new BadRequestException("The image is too large (at most " + MAX_PIXELS / 1_000_000 + " megapixels)");
				}
				return new long[]{width, height};
			} finally {
				reader.dispose();
			}
		} catch (IOException e) {
			throw new BadRequestException("The file is not a valid image");
		}
	}

	private static byte[] writePng(BufferedImage image) throws IOException {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		ImageIO.write(image, "png", out);
		return out.toByteArray();
	}

	private static byte[] writeJpeg(BufferedImage image) throws IOException {
		// JPEG has no alpha and the writer wants plain RGB
		BufferedImage rgb = image;
		if (image.getType() != BufferedImage.TYPE_INT_RGB && image.getType() != BufferedImage.TYPE_3BYTE_BGR) {
			rgb = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_RGB);
			Graphics2D g = rgb.createGraphics();
			g.drawImage(image, 0, 0, Color.WHITE, null);
			g.dispose();
		}

		ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		try (ImageOutputStream stream = ImageIO.createImageOutputStream(out)) {
			writer.setOutput(stream);
			ImageWriteParam param = writer.getDefaultWriteParam();
			param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
			param.setCompressionQuality(JPEG_QUALITY);
			writer.write(null, new IIOImage(rgb, null, null), param);
		} finally {
			writer.dispose();
		}
		return out.toByteArray();
	}
}
