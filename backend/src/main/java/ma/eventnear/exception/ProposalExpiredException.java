package ma.eventnear.exception;

import org.springframework.http.HttpStatus;

public class ProposalExpiredException extends ApiException {

    public ProposalExpiredException(String message) {
        super(HttpStatus.BAD_REQUEST, message);
    }
}
