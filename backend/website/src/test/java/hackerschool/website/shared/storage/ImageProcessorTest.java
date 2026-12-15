package hackerschool.website.shared.storage;

import hackerschool.website.shared.exception.BadRequestException;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.zip.CRC32;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ImageProcessorTest {

	private final ImageProcessor processor = new ImageProcessor();

	@Test
	void bigPhotoIsShrunkToTheMaximumSide() throws Exception {
		ImageProcessor.Result result = processor.process(jpeg(4000, 3000), "image/jpeg");

		BufferedImage out = read(result);
		assertEquals(".jpg", result.extension());
		assertEquals(ImageProcessor.MAX_SIDE, out.getWidth());
		assertEquals(1440, out.getHeight());
	}

	@Test
	void smallImageKeepsItsSize() throws Exception {
		BufferedImage out = read(processor.process(jpeg(800, 600), "image/jpeg"));
		assertEquals(800, out.getWidth());
		assertEquals(600, out.getHeight());
	}

	// A phone stores "rotate 90°" in EXIF instead of turning the pixels; the saved image must be upright,
	// and nothing from the original metadata (here a comment standing in for GPS data) may survive
	@Test
	void photoIsTurnedUprightAndLosesItsMetadata() throws Exception {
		byte[] original = withExifOrientation(withComment(jpeg(400, 200), "GPS 38.7369N 9.1386W"), 6);
		assertTrue(contains(original, "GPS 38.7369N"));

		ImageProcessor.Result result = processor.process(original, "image/jpeg");

		BufferedImage out = read(result);
		assertEquals(200, out.getWidth());
		assertEquals(400, out.getHeight());
		assertFalse(contains(result.bytes(), "GPS 38.7369N"));
		assertFalse(contains(result.bytes(), "Exif"));
	}

	@Test
	void pngStaysPngWithItsTransparency() throws Exception {
		BufferedImage image = new BufferedImage(300, 200, BufferedImage.TYPE_INT_ARGB);
		ByteArrayOutputStream png = new ByteArrayOutputStream();
		ImageIO.write(image, "png", png);

		ImageProcessor.Result result = processor.process(png.toByteArray(), "image/png");

		assertEquals(".png", result.extension());
		assertTrue(read(result).getColorModel().hasAlpha());
	}

	@Test
	void somethingThatIsNotAnImageIsRefused() {
		byte[] html = "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);
		assertThrows(BadRequestException.class, () -> processor.process(html, "image/png"));
	}

	// A tiny file whose header claims 100000 x 100000 pixels: refused before anything is decoded
	@Test
	void hugeDimensionsAreRefusedBeforeDecoding() {
		byte[] bomb = pngHeader(100_000, 100_000);
		assertTrue(bomb.length < 100);
		assertThrows(BadRequestException.class, () -> processor.process(bomb, "image/png"));
	}

	private static byte[] jpeg(int width, int height) throws IOException {
		BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
		Graphics2D g = image.createGraphics();
		g.setColor(Color.GREEN);
		g.fillRect(0, 0, width / 2, height);
		g.dispose();
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		ImageIO.write(image, "jpeg", out);
		return out.toByteArray();
	}

	private static BufferedImage read(ImageProcessor.Result result) throws IOException {
		return ImageIO.read(new ByteArrayInputStream(result.bytes()));
	}

	// Inserts a JPEG segment right after the start-of-image marker
	private static byte[] insertSegment(byte[] jpeg, int marker, byte[] payload) {
		ByteBuffer out = ByteBuffer.allocate(jpeg.length + payload.length + 4);
		out.put(jpeg, 0, 2);
		out.put((byte) 0xFF).put((byte) marker).putShort((short) (payload.length + 2)).put(payload);
		out.put(jpeg, 2, jpeg.length - 2);
		return out.array();
	}

	private static byte[] withComment(byte[] jpeg, String text) {
		return insertSegment(jpeg, 0xFE, text.getBytes(StandardCharsets.US_ASCII));
	}

	// EXIF block with only the orientation tag (0x0112)
	private static byte[] withExifOrientation(byte[] jpeg, int orientation) {
		ByteBuffer exif = ByteBuffer.allocate(6 + 8 + 2 + 12 + 4);
		exif.put("Exif\0\0".getBytes(StandardCharsets.US_ASCII));
		exif.put("MM".getBytes(StandardCharsets.US_ASCII)).putShort((short) 42).putInt(8);
		exif.putShort((short) 1);
		exif.putShort((short) 0x0112).putShort((short) 3).putInt(1).putShort((short) orientation).putShort((short) 0);
		exif.putInt(0);
		return insertSegment(jpeg, 0xE1, exif.array());
	}

	private static byte[] pngHeader(int width, int height) {
		ByteBuffer ihdr = ByteBuffer.allocate(17);
		ihdr.put("IHDR".getBytes(StandardCharsets.US_ASCII)).putInt(width).putInt(height)
				.put((byte) 8).put((byte) 6).put((byte) 0).put((byte) 0).put((byte) 0);
		CRC32 crc = new CRC32();
		crc.update(ihdr.array());
		ByteBuffer png = ByteBuffer.allocate(8 + 4 + 17 + 4);
		png.put(new byte[]{(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'});
		png.putInt(13).put(ihdr.array()).putInt((int) crc.getValue());
		return png.array();
	}

	private static boolean contains(byte[] haystack, String needle) {
		return new String(haystack, StandardCharsets.ISO_8859_1).contains(needle);
	}
}
