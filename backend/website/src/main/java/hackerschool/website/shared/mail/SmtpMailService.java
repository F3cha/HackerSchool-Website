package hackerschool.website.shared.mail;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Sends through the SMTP server in {@code spring.mail.*}.
 */
@Service
@EnableConfigurationProperties(MailProperties.class)
@RequiredArgsConstructor
public class SmtpMailService implements MailService {

	private final JavaMailSender mailSender;
	private final MailProperties mailProperties;

	@Override
	public void send(String to, String subject, String body) {
		SimpleMailMessage message = new SimpleMailMessage();
		message.setFrom(mailProperties.from());
		message.setTo(to);
		message.setSubject(subject);
		message.setText(body);
		mailSender.send(message);
	}

}
