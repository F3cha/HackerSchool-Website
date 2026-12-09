package hackerschool.website.support;

import hackerschool.website.shared.mail.MailService;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

/**
 * Records emails instead of sending them. Add {@code @Import(RecordingMailService.Config.class)} to a test.
 */
public class RecordingMailService implements MailService {

	private static final Pattern LINK_TOKEN = Pattern.compile("/set-password\\?token=([A-Za-z0-9_-]+)");

	public record SentMail(String to, String subject, String body) {

		public String linkToken() {
			Matcher matcher = LINK_TOKEN.matcher(body);
			assertTrue(matcher.find(), body);
			return matcher.group(1);
		}
	}

	@TestConfiguration
	public static class Config {
		@Bean
		@Primary
		RecordingMailService recordingMailService() {
			return new RecordingMailService();
		}
	}

	public final List<SentMail> sent = new CopyOnWriteArrayList<>();

	@Override
	public void send(String to, String subject, String body) {
		sent.add(new SentMail(to, subject, body));
	}

	// Emails are sent asynchronously after commit
	public SentMail await(String to, String subjectPart) throws InterruptedException {
		for (int i = 0; i < 50; i++) {
			for (SentMail m : sent) {
				if (m.to().equals(to) && m.subject().contains(subjectPart)) {
					return m;
				}
			}
			Thread.sleep(100);
		}
		return fail("No '" + subjectPart + "' email sent to " + to);
	}
}
