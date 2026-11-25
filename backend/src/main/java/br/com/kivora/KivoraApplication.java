package br.com.kivora;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class KivoraApplication {
    public static void main(String[] args) { SpringApplication.run(KivoraApplication.class, args); }
}
