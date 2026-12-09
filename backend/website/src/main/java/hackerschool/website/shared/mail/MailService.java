package hackerschool.website.shared.mail;

/**
 * Sends plain-text emails. Call it after the transaction commits (see the auth mail listener),
 * so nobody gets a link to something that was rolled back.
 */
public interface MailService {

	void send(String to, String subject, String body);

}
