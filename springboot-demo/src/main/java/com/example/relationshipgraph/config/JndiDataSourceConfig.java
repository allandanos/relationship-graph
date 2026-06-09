package com.example.relationshipgraph.config;

import org.springframework.beans.factory.BeanCreationException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jndi.JndiTemplate;

import javax.sql.DataSource;

@Configuration
@Profile("!local")
@ConditionalOnProperty(prefix = "spring.datasource", name = "jndi-name")
public class JndiDataSourceConfig {

    @Bean(destroyMethod = "")
    @ConditionalOnMissingBean(DataSource.class)
    public DataSource dataSource(@Value("${spring.datasource.jndi-name}") String jndiName) {
        try {
            return new JndiTemplate().lookup(jndiName, DataSource.class);
        } catch (Exception e) {
            throw new BeanCreationException("JNDI DataSource lookup failed: " + jndiName, e);
        }
    }
}
